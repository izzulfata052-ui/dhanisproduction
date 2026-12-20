-- Migration 004: privacy consent evidence and data-subject requests

CREATE TABLE IF NOT EXISTS `privacy_consents` (
  `id` CHAR(36) NOT NULL,
  `user_id` CHAR(36) NULL,
  `customer_id` CHAR(36) NULL,
  `document_type` VARCHAR(32) NOT NULL,
  `document_version` VARCHAR(32) NOT NULL,
  `consented_at` DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  `ip_address` VARCHAR(45) NULL,
  PRIMARY KEY (`id`),
  KEY `idx_privacy_consents_user` (`user_id`, `document_type`, `consented_at`),
  KEY `idx_privacy_consents_customer` (`customer_id`, `document_type`, `consented_at`),
  CONSTRAINT `fk_privacy_consents_user` FOREIGN KEY (`user_id`) REFERENCES `users` (`id`) ON DELETE SET NULL,
  CONSTRAINT `fk_privacy_consents_customer` FOREIGN KEY (`customer_id`) REFERENCES `customers` (`id`) ON DELETE SET NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS `data_requests` (
  `id` CHAR(36) NOT NULL,
  `request_type` VARCHAR(32) NOT NULL,
  `full_name` VARCHAR(160) NOT NULL,
  `email` VARCHAR(191) NOT NULL,
  `details` TEXT NULL,
  `status` VARCHAR(32) NOT NULL DEFAULT 'Pending',
  `requested_at` DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  `processed_at` DATETIME NULL,
  `processed_by` CHAR(36) NULL,
  `resolution_note` TEXT NULL,
  `ip_address` VARCHAR(45) NULL,
  PRIMARY KEY (`id`),
  KEY `idx_data_requests_status` (`status`, `requested_at`),
  KEY `idx_data_requests_email` (`email`, `requested_at`),
  CONSTRAINT `fk_data_requests_processor` FOREIGN KEY (`processed_by`) REFERENCES `users` (`id`) ON DELETE SET NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
