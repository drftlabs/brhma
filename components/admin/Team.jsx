'use client';
import { useState } from 'react';
import { api, useData, Status, Table, Dialog, Input, Check } from './ui';
import { ALL_PERMISSIONS, PERMISSION_LABELS } from '@/lib/permissions';

const Ticks = ({ value, onChange }) => (
  <fieldset className="a-many"><legend>Tabs and permissions</legend>
    {ALL_PERMISSIONS.map((p) => <Check key={p} label={PERMISSION_LABELS[p]} checked={value.includes(p)} onChange={(on) => onChange(on ? [...value, p] : value.filter((x) => x !== p))} />)}
  </fieldset>
);

export default function Team() {
  const { data, error, loading, reload } = useData('/api/admin/team');
  const [role, setRole] = useState(null);
  const [user, setUser] = useState(null);
  const [message, setMessage] = useState('');
  const run = async (promise, done) => { const r = await promise; if (!r.ok) { setMessage(r.data.error); return; } setMessage(done || 'Saved.'); setRole(null); setUser(null); reload(); };
  const roleName = (id) => data?.roles.find((r) => r.id === id)?.name || '';
  const roleSelect = (v, set) => <Input label="Role" as="select" value={v || ''} onChange={(e) => set(e.target.value)}><option value="">No role</option>{data.roles.map((r) => <option key={r.id} value={r.id}>{r.name}</option>)}</Input>;

  return (
    <section>
      <h2>Team and roles</h2>
      <p className="s-sub">A person can use the tabs in their role plus any ticked for them.</p>
      <p className="s-error" role="status">{message}</p>
      <Status loading={loading} error={error} />
      {data && (
        <>
          <div className="a-actions">
            <button type="button" className="s-btn" onClick={() => { setMessage(''); setUser({ userId: '', displayName: '', password: '', roleId: '', permissions: [] }); }}>Add staff user</button>
            <button type="button" className="s-btn s-ghost" onClick={() => { setMessage(''); setRole({ name: '', permissions: [] }); }}>Add role</button>
          </div>
          <Table rows={data.members} keyOf={(m) => m.user_id} columns={[
            { k: 'username', label: 'User ID' }, { k: 'display_name', label: 'Name' },
            { k: 'role_id', label: 'Role', render: (m) => (m.is_owner ? 'Owner' : roleName(m.role_id) || 'None') },
            { k: 'active', label: 'Status', render: (m) => (m.active ? 'Active' : 'Off') },
            { k: 'x', label: '', render: (m) => !m.is_owner && <button type="button" className="s-link" onClick={() => { setMessage(''); setUser({ id: m.user_id, userId: m.username, displayName: m.display_name || '', roleId: m.role_id || '', permissions: m.permissions || [], active: m.active, newPassword: '' }); }}>Manage</button> },
          ]} />
          <h3>Roles</h3>
          <Table rows={data.roles} empty="No roles yet." columns={[
            { k: 'name', label: 'Role' }, { k: 'permissions', label: 'Can use', render: (r) => r.permissions.map((p) => PERMISSION_LABELS[p]).join(', ') || 'Nothing' },
            { k: 'x', label: '', render: (r) => <button type="button" className="s-link" onClick={() => { setMessage(''); setRole(r); }}>Edit</button> },
          ]} />
        </>
      )}
      {role && (
        <Dialog title={role.id ? 'Edit role' : 'Add role'} onClose={() => setRole(null)}>
          <Input label="Role name" value={role.name} onChange={(e) => setRole({ ...role, name: e.target.value })} />
          <Ticks value={role.permissions} onChange={(permissions) => setRole({ ...role, permissions })} />
          <p className="s-error">{message}</p>
          <div className="a-actions">
            <button type="button" className="s-btn" onClick={() => run(api('/api/admin/team', { type: 'role', ...role }))}>Save role</button>
            {role.id && <button type="button" className="s-btn s-ghost" onClick={() => { if (window.confirm('Delete this role?')) run(api('/api/admin/team?role=' + role.id, undefined, 'DELETE'), 'Role deleted.'); }}>Delete</button>}
          </div>
        </Dialog>
      )}
      {user && !user.id && (
        <Dialog title="Add staff user" onClose={() => setUser(null)}>
          <form className="s-form" onSubmit={(e) => { e.preventDefault(); run(api('/api/admin/team', user), 'Staff user created. Share the User ID and password privately.'); }}>
            <Input label="User ID" help="No email needed." required autoCapitalize="none" autoComplete="off" value={user.userId} onChange={(e) => setUser({ ...user, userId: e.target.value })} />
            <Input label="Name" value={user.displayName} onChange={(e) => setUser({ ...user, displayName: e.target.value })} />
            <Input label="Password (10 characters or more)" type="password" required minLength={10} autoComplete="new-password" value={user.password} onChange={(e) => setUser({ ...user, password: e.target.value })} />
            {roleSelect(user.roleId, (roleId) => setUser({ ...user, roleId }))}
            <Ticks value={user.permissions} onChange={(permissions) => setUser({ ...user, permissions })} />
            <p className="s-error">{message}</p>
            <button type="submit" className="s-btn s-full">Create</button>
          </form>
        </Dialog>
      )}
      {user?.id && (
        <Dialog title={'Manage ' + user.userId} onClose={() => setUser(null)}>
          <Input label="Name" value={user.displayName} onChange={(e) => setUser({ ...user, displayName: e.target.value })} />
          {roleSelect(user.roleId, (roleId) => setUser({ ...user, roleId }))}
          <Ticks value={user.permissions} onChange={(permissions) => setUser({ ...user, permissions })} />
          <Check label="Account is active" checked={user.active} onChange={(active) => setUser({ ...user, active })} />
          <button type="button" className="s-btn s-full" onClick={() => run(api('/api/admin/team', { id: user.id, displayName: user.displayName, roleId: user.roleId, permissions: user.permissions, active: user.active }, 'PATCH'))}>Save</button>
          <Input label="New password" type="password" autoComplete="new-password" value={user.newPassword} onChange={(e) => setUser({ ...user, newPassword: e.target.value })} />
          <p className="s-error">{message}</p>
          <div className="a-actions">
            <button type="button" className="s-btn s-ghost" disabled={user.newPassword.length < 10} onClick={() => run(api('/api/admin/team', { id: user.id, password: user.newPassword }, 'PATCH'), 'Password reset.')}>Reset password</button>
            <button type="button" className="s-btn s-ghost" onClick={() => { if (window.confirm('Delete this user?')) run(api('/api/admin/team?id=' + user.id, undefined, 'DELETE'), 'User deleted.'); }}>Delete user</button>
          </div>
        </Dialog>
      )}
    </section>
  );
}
