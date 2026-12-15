-- Source-backed public coverage fact cache only. NO PATIENT / MEMBER INFORMATION.
CREATE TABLE IF NOT EXISTS coverage_evidence (
  plan_id TEXT NOT NULL,
  benefit_year INTEGER NOT NULL,
  rxcui TEXT NOT NULL,
  coverage TEXT NOT NULL CHECK (coverage IN ('Covered','NotCovered','GenericCovered','DataNotProvided','Unknown')),
  generic_rxcui TEXT,
  retrieved_at TEXT NOT NULL,
  source_agency TEXT NOT NULL,
  source_documentation_url TEXT NOT NULL,
  raw_response_sha256 TEXT NOT NULL,
  PRIMARY KEY (plan_id, benefit_year, rxcui)
);
CREATE INDEX IF NOT EXISTS idx_coverage_evidence_year ON coverage_evidence(benefit_year);
