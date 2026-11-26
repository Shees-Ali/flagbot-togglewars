// The current time, behind an interface so tests can fix it (e.g. to test expiry).
export interface Clock {
  now(): Date;
}
