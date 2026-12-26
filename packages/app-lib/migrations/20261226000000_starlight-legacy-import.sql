-- Complete the private legacy snapshot after StarLight's original screenshot,
-- log sharing and sync migrations. Only columns missing in that history belong
-- here. The source app.db is opened read-only by complete_startup_import.
ALTER TABLE log_share_settings ADD COLUMN metadata_enabled INTEGER NOT NULL DEFAULT FALSE;
ALTER TABLE crash_analysis_ai_settings ADD COLUMN ai_source TEXT NOT NULL DEFAULT 'logshare';
ALTER TABLE settings ADD COLUMN show_files_tab_in_instances INTEGER NOT NULL DEFAULT TRUE CHECK (show_files_tab_in_instances IN (0, 1));
ALTER TABLE settings ADD COLUMN show_worlds_tab_in_instances INTEGER NOT NULL DEFAULT TRUE CHECK (show_worlds_tab_in_instances IN (0, 1));
ALTER TABLE settings ADD COLUMN show_skin_selector_in_sidebar INTEGER NOT NULL DEFAULT TRUE CHECK (show_skin_selector_in_sidebar IN (0, 1));

UPDATE settings SET
    show_files_tab_in_instances = COALESCE(json_extract(feature_flags, '$.show_files_tab_in_instances'), TRUE),
    show_worlds_tab_in_instances = COALESCE(json_extract(feature_flags, '$.show_worlds_tab_in_instances'), TRUE),
    show_skin_selector_in_sidebar = COALESCE(json_extract(feature_flags, '$.show_skin_selector_in_sidebar'), TRUE)
WHERE json_valid(feature_flags);
