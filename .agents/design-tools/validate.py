"""Validate the Dhanis design team files. Requires Python 3.11 or later."""

import argparse
import json
import re
import subprocess
import tomllib
import xml.etree.ElementTree as ET
from pathlib import Path


ROOT = Path(__file__).resolve().parents[2]
SKILLS = ROOT / ".agents" / "skills"
AGENTS = ROOT / ".codex" / "agents"
TOOLS = ROOT / ".agents" / "design-tools"
DOCS = ROOT / "docs" / "design-agent-team"


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--check-sources", action="store_true", help="Check the local upstream checkouts")
    args = parser.parse_args()
    errors = []
    skill_names = set()
    agent_names = set()

    for path in sorted(SKILLS.glob("dhanis-*/SKILL.md")):
        text = path.read_text(encoding="utf-8")
        header = re.match(r"\A---\n(.*?)\n---(?:\n|\Z)", text, re.DOTALL)
        if not header:
            errors.append(f"Missing skill frontmatter: {path.relative_to(ROOT)}")
            continue
        name = re.search(r"^name:\s*([^\n]+)", header[1], re.MULTILINE)
        description = re.search(r"^description:\s*\S.+", header[1], re.MULTILINE)
        if not name or name[1].strip() != path.parent.name or not description:
            errors.append(f"Invalid skill metadata: {path.relative_to(ROOT)}")
        else:
            skill_names.add(name[1].strip())

    for path in sorted(AGENTS.glob("*.toml")):
        try:
            agent = tomllib.loads(path.read_text(encoding="utf-8"))
        except tomllib.TOMLDecodeError as error:
            errors.append(f"Invalid TOML in {path.relative_to(ROOT)}: {error}")
            continue
        name = agent.get("name", "")
        if not all(isinstance(agent.get(key), str) and agent[key].strip()
                   for key in ("name", "description", "developer_instructions")):
            errors.append(f"Missing agent fields: {path.relative_to(ROOT)}")
        if name in agent_names:
            errors.append(f"Duplicate agent: {name}")
        agent_names.add(name)

    if "dhanis-design-team" not in skill_names or not agent_names:
        errors.append("The team skill or agent profiles are missing")

    sources = json.loads((TOOLS / "sources.json").read_text(encoding="utf-8"))
    source_ids = set()
    for source in sources:
        source_id = source["id"]
        if source_id in source_ids or not re.fullmatch(r"[0-9a-f]{40}", source["revision"]):
            errors.append(f"Invalid source entry: {source_id}")
        source_ids.add(source_id)
        if args.check_sources:
            checkout = ROOT / "tmp" / "dhanis-design-tools" / source_id
            if not (checkout / source["entry"]).is_file():
                errors.append(f"Missing source entry: {source_id}")
                continue
            result = subprocess.run(["git", "-C", str(checkout), "rev-parse", "HEAD"],
                                    capture_output=True, text=True, check=False)
            if result.returncode or result.stdout.strip() != source["revision"]:
                errors.append(f"Source revision mismatch: {source_id}")

    architecture = json.loads((DOCS / "website.architecture.json").read_text(encoding="utf-8"))
    components = architecture["components"]
    component_ids = {component["id"] for component in components}
    if len(component_ids) != len(components):
        errors.append("Duplicate architecture component")
    for component in components:
        for source in component.get("sources", []):
            if not (ROOT / source["path"]).is_file():
                errors.append(f"Missing architecture source: {source['path']}")
    for connection in architecture.get("connections", []):
        if connection["from"] not in component_ids or connection["to"] not in component_ids:
            errors.append(f"Unknown component in connection: {connection['id']}")

    svg = ET.parse(DOCS / "website-map.svg").getroot()
    if not svg.get("viewBox") or not svg.get("aria-labelledby"):
        errors.append("The website map needs a viewBox and accessible labels")

    guide = ROOT / "docs" / "design-agent-team.md"
    for skill_name in re.findall(r"\$(dhanis-[a-z-]+)", guide.read_text(encoding="utf-8")):
        if skill_name not in skill_names:
            errors.append(f"Unknown skill in team guide: {skill_name}")
    for path in [guide, *SKILLS.glob("dhanis-*/SKILL.md")]:
        for link in re.findall(r"\[[^\]]+\]\(([^)]+)\)", path.read_text(encoding="utf-8")):
            if "://" not in link and not link.startswith("#"):
                if not (path.parent / link.split("#", 1)[0]).exists():
                    errors.append(f"Broken link in {path.relative_to(ROOT)}: {link}")

    if errors:
        for error in errors:
            print(error)
        return 1
    print(f"Validated {len(skill_names)} skills, {len(agent_names)} agents, "
          f"{len(source_ids)} sources and {len(component_ids)} architecture components.")
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
