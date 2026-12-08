/**
 * The orphan number (raqm) as typed or pasted: "ACF-150264", "@150264" and " 150 264 " all become "150264". Digits only, 3 to 30.
 * Returns '' when it is not a valid number.
 */
export function cleanOrphanNumber(input: string): string {
  const d = String(input ?? '').replace(/^[\s@]*(acf-?)?/i, '').replace(/[\s٠-٩]/g, (c) => (/\s/.test(c) ? '' : String(c.charCodeAt(0) - 0x660)));
  return /^[0-9]{3,30}$/.test(d) ? d : '';
}

/** A teacher's number as typed: "KFT-2585", "ALM-2585" or "MAT-2585" become "2585" (the website's rule). Digits only, 3 to 30; '' when not valid. */
export function cleanTeacherNumber(input: string): string {
  const d = String(input ?? '').replace(/\s+/g, '').replace(/^(kft|alm|mat)-?/i, '');
  return /^[0-9]{3,30}$/.test(d) ? d : '';
}
