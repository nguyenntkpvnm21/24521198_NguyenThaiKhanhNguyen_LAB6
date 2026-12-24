CREATE TABLE users (
 id UUID PRIMARY KEY, firebase_uid VARCHAR(128) NOT NULL UNIQUE,
 display_name VARCHAR(80) NOT NULL, created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE TABLE roles (id VARCHAR(32) PRIMARY KEY, name VARCHAR(32) NOT NULL UNIQUE);
CREATE TABLE user_roles (
 user_id UUID NOT NULL REFERENCES users(id) ON DELETE RESTRICT,
 role_id VARCHAR(32) NOT NULL REFERENCES roles(id) ON DELETE RESTRICT,
 PRIMARY KEY(user_id,role_id)
);
CREATE INDEX user_roles_role_id_idx ON user_roles(role_id);
CREATE TABLE moderation_audit (
 id UUID PRIMARY KEY, actor_id UUID NOT NULL REFERENCES users(id) ON DELETE RESTRICT,
 request_id UUID NOT NULL, target_id VARCHAR(120) NOT NULL,
 action VARCHAR(32) NOT NULL CHECK(action IN ('reviewed','request_context')),
 action_timestamp TIMESTAMPTZ NOT NULL DEFAULT now(),
 UNIQUE(actor_id,request_id)
);
CREATE INDEX moderation_audit_target_id_action_timestamp_idx ON moderation_audit(target_id,action_timestamp);
INSERT INTO roles(id,name) VALUES ('member','member'),('moderator','moderator');
CREATE FUNCTION reject_audit_mutation() RETURNS trigger LANGUAGE plpgsql AS $$
 BEGIN RAISE EXCEPTION 'APPEND_ONLY_AUDIT'; END;
$$;
CREATE TRIGGER audit_no_edit BEFORE UPDATE OR DELETE ON moderation_audit FOR EACH ROW EXECUTE FUNCTION reject_audit_mutation();
CREATE TRIGGER audit_no_truncate BEFORE TRUNCATE ON moderation_audit FOR EACH STATEMENT EXECUTE FUNCTION reject_audit_mutation();
REVOKE UPDATE,DELETE,TRUNCATE ON moderation_audit FROM PUBLIC;
