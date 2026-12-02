/** Spring Security permission codes plus the FDP-specific Insert code. */
export enum PermissionCode {
  Administration = 'A',
  Create = 'C',
  Delete = 'D',
  Insert = 'I',
  Read = 'R',
  Write = 'W',
}

/** Membership names as the backend seeds them; they are data, so an installation can differ. */
export enum MembershipName {
  Owner = 'Owner',
  DataProvider = 'Data Provider',
}
