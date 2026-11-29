CREATE TABLE IF NOT EXISTS users (
  id UUID PRIMARY KEY,
  name TEXT NOT NULL CHECK (length(name) BETWEEN 1 AND 160),
  email TEXT NOT NULL UNIQUE,
  password_hash TEXT NOT NULL,
  role TEXT NOT NULL DEFAULT 'owner' CHECK (role IN ('owner','member')),
  company TEXT NOT NULL DEFAULT '', avatar TEXT NOT NULL DEFAULT '',
  demo_seeded_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(), updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE TABLE IF NOT EXISTS leads (
  id UUID NOT NULL, owner_id UUID NOT NULL,
  name TEXT NOT NULL CHECK (length(name) BETWEEN 1 AND 160),
  email TEXT NOT NULL DEFAULT '', phone TEXT NOT NULL DEFAULT '', company TEXT NOT NULL DEFAULT '',
  status TEXT NOT NULL DEFAULT 'New' CHECK(status IN ('New','Qualified','Proposal','Won','Lost')),
  priority TEXT NOT NULL DEFAULT 'Medium' CHECK(priority IN ('Low','Medium','High')),
  source TEXT NOT NULL DEFAULT 'Other' CHECK(source IN ('Website','Referral','Cold Outreach','Social','Event','Other')),
  value NUMERIC(16,2) NOT NULL DEFAULT 0 CHECK(value >= 0),
  notes TEXT NOT NULL DEFAULT '', tags TEXT[] NOT NULL DEFAULT '{}',
  ai_summary TEXT NOT NULL DEFAULT '', ai_risk_score INTEGER CHECK(ai_risk_score BETWEEN 0 AND 100),
  sort_order INTEGER NOT NULL DEFAULT 0,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(), updated_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  PRIMARY KEY(owner_id,id)
);
CREATE TABLE IF NOT EXISTS contacts (
  id UUID NOT NULL, owner_id UUID NOT NULL,
  name TEXT NOT NULL CHECK (length(name) BETWEEN 1 AND 160),
  email TEXT NOT NULL DEFAULT '', phone TEXT NOT NULL DEFAULT '', company TEXT NOT NULL DEFAULT '',
  title TEXT NOT NULL DEFAULT '', notes TEXT NOT NULL DEFAULT '', tags TEXT[] NOT NULL DEFAULT '{}',
  favorite BOOLEAN NOT NULL DEFAULT false,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(), updated_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  PRIMARY KEY(owner_id,id)
);
CREATE TABLE IF NOT EXISTS tasks (
  id UUID NOT NULL, owner_id UUID NOT NULL,
  title TEXT NOT NULL CHECK(length(title) BETWEEN 1 AND 240), description TEXT NOT NULL DEFAULT '',
  due_date TIMESTAMPTZ, completed_at TIMESTAMPTZ,
  status TEXT NOT NULL DEFAULT 'Pending' CHECK(status IN ('Pending','In Progress','Completed')),
  priority TEXT NOT NULL DEFAULT 'Medium' CHECK(priority IN ('Low','Medium','High')),
  related_lead UUID, related_contact UUID,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(), updated_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  PRIMARY KEY(owner_id,id)
);
CREATE TABLE IF NOT EXISTS notes (
  id UUID NOT NULL, owner_id UUID NOT NULL,
  content TEXT NOT NULL CHECK(length(content) BETWEEN 1 AND 20000),
  lead_id UUID, contact_id UUID, pinned BOOLEAN NOT NULL DEFAULT false,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(), updated_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  PRIMARY KEY(owner_id,id)
);
CREATE INDEX IF NOT EXISTS leads_owner_page ON leads(owner_id,created_at DESC,id DESC);
CREATE INDEX IF NOT EXISTS leads_owner_stage ON leads(owner_id,status);
CREATE INDEX IF NOT EXISTS contacts_owner_page ON contacts(owner_id,created_at DESC,id DESC);
CREATE INDEX IF NOT EXISTS tasks_owner_page ON tasks(owner_id,created_at DESC,id DESC);
CREATE INDEX IF NOT EXISTS tasks_owner_status ON tasks(owner_id,status);
CREATE INDEX IF NOT EXISTS notes_owner_page ON notes(owner_id,created_at DESC,id DESC);
CREATE INDEX IF NOT EXISTS tasks_lead ON tasks(owner_id,related_lead);
CREATE INDEX IF NOT EXISTS tasks_contact ON tasks(owner_id,related_contact);
CREATE INDEX IF NOT EXISTS notes_lead ON notes(owner_id,lead_id);
CREATE INDEX IF NOT EXISTS notes_contact ON notes(owner_id,contact_id);
CREATE TABLE IF NOT EXISTS distributed_demo_checks (
  id UUID NOT NULL, owner_id UUID NOT NULL, marker TEXT NOT NULL, created_at TIMESTAMPTZ NOT NULL DEFAULT now(), PRIMARY KEY(owner_id,id)
);
CREATE INDEX IF NOT EXISTS leads_owner_recent ON leads(owner_id,updated_at DESC,id DESC);
CREATE TABLE IF NOT EXISTS load_test_accounts (
  owner_id UUID PRIMARY KEY,
  fixture_id UUID NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

SELECT create_reference_table('users');
SELECT create_distributed_table('leads','owner_id',colocate_with=>'none',shard_count=>12);
SELECT create_distributed_table('contacts','owner_id',colocate_with=>'leads');
SELECT create_distributed_table('tasks','owner_id',colocate_with=>'leads');
SELECT create_distributed_table('notes','owner_id',colocate_with=>'leads');
SELECT create_distributed_table('distributed_demo_checks','owner_id',colocate_with=>'leads');
SELECT create_reference_table('load_test_accounts');
ALTER TABLE leads ADD CONSTRAINT leads_owner_fk FOREIGN KEY(owner_id) REFERENCES users(id);
ALTER TABLE contacts ADD CONSTRAINT contacts_owner_fk FOREIGN KEY(owner_id) REFERENCES users(id);
ALTER TABLE tasks ADD CONSTRAINT tasks_owner_fk FOREIGN KEY(owner_id) REFERENCES users(id);
ALTER TABLE notes ADD CONSTRAINT notes_owner_fk FOREIGN KEY(owner_id) REFERENCES users(id);
ALTER TABLE load_test_accounts ADD CONSTRAINT load_test_accounts_owner_fk FOREIGN KEY(owner_id) REFERENCES users(id);
ALTER TABLE tasks ADD CONSTRAINT tasks_lead_fk FOREIGN KEY(owner_id,related_lead) REFERENCES leads(owner_id,id);
ALTER TABLE tasks ADD CONSTRAINT tasks_contact_fk FOREIGN KEY(owner_id,related_contact) REFERENCES contacts(owner_id,id);
ALTER TABLE notes ADD CONSTRAINT notes_lead_fk FOREIGN KEY(owner_id,lead_id) REFERENCES leads(owner_id,id);
ALTER TABLE notes ADD CONSTRAINT notes_contact_fk FOREIGN KEY(owner_id,contact_id) REFERENCES contacts(owner_id,id);
