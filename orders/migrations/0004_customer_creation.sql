-- Replaying a form after a dropped response must not create a second customer.
-- Only identifiers are stored. The customer's details remain in the customer table.
CREATE TABLE IF NOT EXISTS customer_creation (
  request_key TEXT PRIMARY KEY NOT NULL,
  member INTEGER NOT NULL REFERENCES member(id),
  customer INTEGER NOT NULL UNIQUE REFERENCES customer(id)
);
