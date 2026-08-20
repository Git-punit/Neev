// Uniqueness constraints double as lookup indexes for every id used by the app.
CREATE CONSTRAINT city_id       IF NOT EXISTS FOR (n:City)             REQUIRE n.id IS UNIQUE;
CREATE CONSTRAINT locality_id   IF NOT EXISTS FOR (n:Locality)         REQUIRE n.id IS UNIQUE;
CREATE CONSTRAINT builder_id    IF NOT EXISTS FOR (n:Builder)          REQUIRE n.id IS UNIQUE;
CREATE CONSTRAINT person_id     IF NOT EXISTS FOR (n:Person)           REQUIRE n.id IS UNIQUE;
CREATE CONSTRAINT project_id    IF NOT EXISTS FOR (n:Project)          REQUIRE n.id IS UNIQUE;
CREATE CONSTRAINT contractor_id IF NOT EXISTS FOR (n:Contractor)       REQUIRE n.id IS UNIQUE;
CREATE CONSTRAINT case_id       IF NOT EXISTS FOR (n:LitigationCase)   REQUIRE n.id IS UNIQUE;
CREATE CONSTRAINT action_id     IF NOT EXISTS FOR (n:RegulatoryAction) REQUIRE n.id IS UNIQUE;
CREATE CONSTRAINT config_id     IF NOT EXISTS FOR (n:Configuration)    REQUIRE n.id IS UNIQUE;
CREATE CONSTRAINT price_id      IF NOT EXISTS FOR (n:PriceObservation) REQUIRE n.id IS UNIQUE;

// Supporting indexes for the filters the UI exposes.
CREATE INDEX builder_name   IF NOT EXISTS FOR (n:Builder)          ON (n.name);
CREATE INDEX project_name   IF NOT EXISTS FOR (n:Project)          ON (n.name);
CREATE INDEX project_status IF NOT EXISTS FOR (n:Project)          ON (n.status);
CREATE INDEX locality_name  IF NOT EXISTS FOR (n:Locality)         ON (n.name);
CREATE INDEX price_quarter  IF NOT EXISTS FOR (n:PriceObservation) ON (n.quarter);
CREATE INDEX config_bhk     IF NOT EXISTS FOR (n:Configuration)    ON (n.bhk);
