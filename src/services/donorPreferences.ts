export function anonymousDefault(id?:string) {
  try {
    return !id || localStorage.getItem('show-name-'+id) !== 'yes';
  } catch { return true; }
}
