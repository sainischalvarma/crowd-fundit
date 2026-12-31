export const field='block w-full mt-2 p-3 rounded-xl border bg-background font-normal';

export default function PasswordFields(){
  return <>
    <label className="block font-semibold">New password
      <input className={field} name="password" required autoComplete="new-password" type="password"/>
      <span className="text-sm text-muted-foreground font-normal">Use a unique passphrase of at least 15 characters.</span>
    </label>
    <label className="block font-semibold">Confirm new password
      <input className={field} name="confirm" required autoComplete="new-password" type="password"/>
    </label>
  </>;
}
