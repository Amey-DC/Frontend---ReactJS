//@ts-nocheck
import React, { useState, useMemo, useCallback } from 'react';
import { Shield, PlusCircle, Edit, Trash2, Save, XCircle, Eye, EyeOff } from 'lucide-react';
import { useApp } from '../context/AppContext';
import { Input } from '../components/ui/input';
import { Button } from '../components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '../components/ui/card';
import { Label } from '../components/ui/label';
import { User, PermissionMap, PermissionTriplet } from '../context/AppContext';
import ReusableTable from '../components/ui/ReusableTable';

const UserManagement = () => {
  const { currentUser, users, addUser, updateUser, getDefaultPermissions } = useApp();
  const [isAddingUser, setIsAddingUser] = useState(false);
  const [editingUserId, setEditingUserId] = useState<number | null>(null);
  const [newUser, setNewUser] = useState<Partial<User>>({
    name: '',
    email: '',
    role: 'Finance User', // Default role
    department: 'Finance',
    status: 'Active',
  });
  const [editedUser, setEditedUser] = useState<Partial<User> | null>(null);
  const [showEditPassword, setShowEditPassword] = useState(false);
  const [showAddPassword, setShowAddPassword] = useState(false);
  const [addError, setAddError] = useState('');
  const [editError, setEditError] = useState('');

  const roles = ['Admin', 'Finance Manager', 'Finance User'];
  const departments = ['Finance', 'HR', 'IT', 'Operations'];
  const statuses = ['Active', 'Inactive'];

  const canManageUsers = currentUser?.role === 'Admin';

  const handleNewUserChange = (e: React.ChangeEvent<HTMLInputElement | HTMLSelectElement>) => {
    const { name, value } = e.target;
    setNewUser((prev) => ({ ...prev, [name]: value }));
  };

  const handleEditedUserChange = (e: React.ChangeEvent<HTMLInputElement | HTMLSelectElement>) => {
    const { name, value } = e.target;
    setEditedUser((prev: any) => (prev ? { ...prev, [name]: value } : null));
  };

  const handlePermissionChange = (
    screenId: keyof PermissionMap,
    permissionType: keyof PermissionTriplet,
    value: boolean
  ) => {
    setEditedUser((prev: any) => {
      if (!prev) return null;

      const currentPermissions = prev.permissions || {};
      const currentScreenPermissions = currentPermissions[screenId] || { view: false, edit: false, delete: false };

      return {
        ...prev,
        permissions: {
          ...currentPermissions,
          [screenId]: {
            ...currentScreenPermissions,
            [permissionType]: value,
          },
        },
      };
    });
  };

  const handleAddUser = () => {
    setAddError(''); // Clear previous errors
    if (!newUser.name || !newUser.email || !newUser.role || !newUser.password) {
      setAddError('Please fill in all required fields.');
      return;
    }

    if (users.some(user => user.email === newUser.email)) {
      setAddError('Email already exists. Please use a different email.');
      return;
    }

    const newId = users.length > 0 ? Math.max(...users.map((u) => u.id)) + 1 : 1;
    const defaultPermissions = getDefaultPermissions(newUser.role); // Now from context
    addUser({
      id: newId,
      name: newUser.name,
      email: newUser.email,
      password: newUser.password,
      role: newUser.role,
      department: newUser.department || 'Finance',
      status: newUser.status || 'Active',
      permissions: defaultPermissions,
    });
    setNewUser({ name: '', email: '', role: 'Finance User', department: 'Finance', status: 'Active', password: '' });
    setIsAddingUser(false);
  };

  const handleEditClick = (user: User) => {
    setEditingUserId(user.id);
    setEditedUser({ ...user });
  };

  const handleSaveEdit = () => {
    setEditError(''); // Clear previous errors
    if (!editedUser || editingUserId === null) {
      return;
    }

    if (users.some(user => user.id !== editedUser.id && user.email === editedUser.email)) {
      setEditError('Email already exists. Please use a different email.');
      return;
    }

    updateUser(editedUser as User);
    setEditingUserId(null);
    setEditedUser(null);
  };

  const handleCancelEdit = () => {
    setEditingUserId(null);
    setEditedUser(null);
  };

  const userColumns = useMemo(
    () => [
      { header: 'ID', accessorKey: 'id' },
      { header: 'Name', accessorKey: 'name' },
      { header: 'Email', accessorKey: 'email' },
      { header: 'Password', accessorKey: 'password', cell: () => '********' },
      { header: 'Role', accessorKey: 'role' },
      { header: 'Department', accessorKey: 'department' },
      { header: 'Status', accessorKey: 'status' },
      {
        header: 'Actions',
        id: 'actions',
        cell: ({ row }: any) => (
          <div className="flex items-center space-x-2">
            {canManageUsers && editingUserId !== row.original.id && (
              <Button variant="ghost" size="sm" onClick={() => handleEditClick(row.original)}>
                <Edit className="w-4 h-4" />
              </Button>
            )}
            {editingUserId === row.original.id && (
              <>
                <Button variant="ghost" size="sm" onClick={handleSaveEdit}>
                  <Save className="w-4 h-4 text-green-600" />
                </Button>
                <Button variant="ghost" size="sm" onClick={handleCancelEdit}>
                  <XCircle className="w-4 h-4 text-red-600" />
                </Button>
              </>
            )}
            {/* <Button variant="ghost" size="sm" className="text-red-600">
              <Trash2 className="w-4 h-4" />
            </Button> */}
          </div>
        ),
      },
    ],
    [users, editingUserId, canManageUsers],
  );

  const tableHeaders = useMemo(() => {
    const headers: Record<string, string> = {};
    const displayHeaders: Record<string, string> = {};
    userColumns.forEach(col => {
      if (col.accessorKey) {
        headers[col.accessorKey] = col.accessorKey;
        displayHeaders[col.accessorKey] = col.header;
      }
    });
    return { headers, displayHeaders };
  }, [userColumns, canManageUsers]);

  const renderEditRow = useCallback((item: User, headers: Record<string, string>, handleEditChange: (id: number, field: string, value: string | string[]) => void) => {
    return (
      <>
        {Object.keys(headers).map((header) => {
          if (header === 'actions') return null;

          if (header === 'id') {
            return (
              <td key={header} className="px-4 py-2 text-sm w-20">
                <Input
                  value={(item as any)[header] || ''}
                  disabled
                  className="w-full bg-gray-100"
                />
              </td>
            );
          }

          if (header === 'password') {
            return (
              <td key={header} className="px-4 py-2 text-sm">
                <div className="relative">
                  <Input
                    name="password"
                    type={showEditPassword ? "text" : "password"}
                    value={(item as any)[header] || ''}
                    onChange={(e) => handleEditChange(item.id, header, e.target.value)}
                    placeholder="User's Password"
                  />
                  <button
                    type="button"
                    onClick={() => setShowEditPassword(!showEditPassword)}
                    className="absolute right-3 top-1/2 -translate-y-1/2 text-gray-400 hover:text-gray-600 transition-colors"
                  >
                    {showEditPassword ? <EyeOff size={16} /> : <Eye size={16} />}
                  </button>
                </div>
              </td>
            );
          }

          if (header === 'role') {
            return (
              <td key={header} className="px-4 py-2 text-sm">
                <select
                  name="role"
                  value={(item as any)[header]}
                  onChange={(e) => handleEditChange(item.id, header, e.target.value)}
                  className="flex h-10 w-full rounded-md border border-input bg-background px-3 py-2 text-sm ring-offset-background file:border-0 file:bg-transparent file:text-sm file:font-medium placeholder:text-muted-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 disabled:cursor-not-allowed disabled:opacity-50"
                >
                  {roles.map((role) => (
                    <option key={role} value={role}>
                      {role}
                    </option>
                  ))}
                </select>
              </td>
            );
          }

          if (header === 'department') {
            return (
              <td key={header} className="px-4 py-2 text-sm">
                <select
                  name="department"
                  value={(item as any)[header]}
                  onChange={(e) => handleEditChange(item.id, header, e.target.value)}
                  className="flex h-10 w-full rounded-md border border-input bg-background px-3 py-2 text-sm ring-offset-background file:border-0 file:bg-transparent file:text-sm file:font-medium placeholder:text-muted-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 disabled:cursor-not-allowed disabled:opacity-50"
                >
                  {departments.map((dept) => (
                    <option key={dept} value={dept}>
                      {dept}
                    </option>
                  ))}
                </select>
              </td>
            );
          }

          if (header === 'status') {
            return (
              <td key={header} className="px-4 py-2 text-sm">
                <select
                  name="status"
                  value={(item as any)[header]}
                  onChange={(e) => handleEditChange(item.id, header, e.target.value)}
                  className="flex h-10 w-full rounded-md border border-input bg-background px-3 py-2 text-sm ring-offset-background file:border-0 file:bg-transparent file:text-sm file:font-medium placeholder:text-muted-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 disabled:cursor-not-allowed disabled:opacity-50"
                >
                  {statuses.map((status) => (
                    <option key={status} value={status}>
                      {status}
                    </option>
                  ))}
                </select>
              </td>
            );
          }

          return (
            <td key={header} className="px-4 py-2 text-sm">
              <Input
                value={(item as any)[header] || ''}
                onChange={(e) => handleEditChange(item.id, header, e.target.value)}
                className="w-full"
              />
            </td>
          );
        })}
      </>
    );
  }, [roles, departments, statuses, showEditPassword]);

  return (
    <div className="space-y-6">
      <h2 className="text-2xl font-bold text-gray-800 flex items-center gap-2">
        <Shield className="w-6 h-6" />
        User Management
      </h2>

      {canManageUsers && (
        <Card>
          <CardHeader>
            <CardTitle>Add New User</CardTitle>
          </CardHeader>
          <CardContent>
            <form onSubmit={(e) => { e.preventDefault(); handleAddUser(); }} className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
              <div>
                <Label htmlFor="name">Name</Label>
                <Input
                  id="name"
                  name="name"
                  value={newUser.name}
                  onChange={handleNewUserChange}
                  placeholder="User's Name"
                  required
                />
              </div>
              <div>
                <Label htmlFor="email">Email</Label>
                <Input
                  id="email"
                  name="email"
                  type="email"
                  value={newUser.email}
                  onChange={handleNewUserChange}
                  placeholder="user@example.com"
                  required
                />
              </div>
              <div>
                <Label htmlFor="password">Password</Label>
                <div className="relative">
                  <Input
                    id="password"
                    name="password"
                    type={showAddPassword ? "text" : "password"}
                    value={newUser.password || ''}
                    onChange={handleNewUserChange}
                    placeholder="User's Password"
                    required
                  />
                  <button
                    type="button"
                    onClick={() => setShowAddPassword(!showAddPassword)}
                    className="absolute right-3 top-1/2 -translate-y-1/2 text-gray-400 hover:text-gray-600 transition-colors"
                  >
                    {showAddPassword ? <EyeOff size={16} /> : <Eye size={16} />}
                  </button>
                </div>
              </div>
              <div>
                <Label htmlFor="role">Role</Label>
                <select
                  id="role"
                  name="role"
                  value={newUser.role}
                  onChange={handleNewUserChange}
                  className="flex h-10 w-full rounded-md border border-input bg-background px-3 py-2 text-sm ring-offset-background file:border-0 file:bg-transparent file:text-sm file:font-medium placeholder:text-muted-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 disabled:cursor-not-allowed disabled:opacity-50"
                >
                  {roles.map((role) => (
                    <option key={role} value={role}>
                      {role}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <Label htmlFor="department">Department</Label>
                <select
                  id="department"
                  name="department"
                  value={newUser.department}
                  onChange={handleNewUserChange}
                  className="flex h-10 w-full rounded-md border border-input bg-background px-3 py-2 text-sm ring-offset-background file:border-0 file:bg-transparent file:text-sm file:font-medium placeholder:text-muted-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 disabled:cursor-not-allowed disabled:opacity-50"
                >
                  {departments.map((dept) => (
                    <option key={dept} value={dept}>
                      {dept}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <Label htmlFor="status">Status</Label>
                <select
                  id="status"
                  name="status"
                  value={newUser.status}
                  onChange={handleNewUserChange}
                  className="flex h-10 w-full rounded-md border border-input bg-background px-3 py-2 text-sm ring-offset-background file:border-0 file:bg-transparent file:text-sm file:font-medium placeholder:text-muted-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 disabled:cursor-not-allowed disabled:opacity-50"
                >
                  {statuses.map((status) => (
                    <option key={status} value={status}>
                      {status}
                    </option>
                  ))}
                </select>
              </div>
              {addError && <p className="text-red-500 text-sm mt-2 col-span-full">{addError}</p>}
              <div className="md:col-span-2 lg:col-span-3 flex justify-end">
                <Button type="submit" className="w-full bg-blue-600  md:w-auto">
                  <PlusCircle className="w-4 h-4 mr-2" /> Add User
                </Button>
              </div>
            </form>
          </CardContent>
        </Card>
      )}

      <Card>
        <CardHeader>
          <CardTitle>User List</CardTitle>
        </CardHeader>
        <CardContent>
          <ReusableTable
            title="Users"
            data={users}
            headers={tableHeaders.headers}
            displayHeaders={tableHeaders.displayHeaders}
            canEdit={canManageUsers}
            editingItems={{ [editingUserId as number]: editedUser }}
            onEdit={(id, field, value) => setEditedUser(prev => prev ? { ...prev, [field]: value } : null)}
            onSave={handleSaveEdit}
            onCancel={handleCancelEdit}
            onStartEdit={(id) => handleEditClick(users.find(u => u.id === id) as User)}
            renderEditRow={renderEditRow}
          />
        </CardContent>
      </Card>

      {editingUserId !== null && editedUser && canManageUsers && (
        <Card>
          <CardHeader>
            <CardTitle>Edit User: {editedUser.name}</CardTitle>
          </CardHeader>
          <CardContent>
            <form className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
              <div>
                <Label htmlFor="edit-name">Name</Label>
                <Input
                  id="edit-name"
                  name="name"
                  value={editedUser.name || ''}
                  onChange={handleEditedUserChange}
                  placeholder="User's Name"
                  required
                />
              </div>
              <div>
                <Label htmlFor="edit-email">Email</Label>
                <Input
                  id="edit-email"
                  name="email"
                  type="email"
                  value={editedUser.email || ''}
                  onChange={handleEditedUserChange}
                  placeholder="user@example.com"
                  required
                />
              </div>
              <div>
                <Label htmlFor="edit-password">Password</Label>
                <div className="relative">
                  <Input
                    id="edit-password"
                    name="password"
                    type={showEditPassword ? "text" : "password"}
                    value={editedUser.password || ''}
                    onChange={handleEditedUserChange}
                    placeholder="User's Password"
                  />
                  <button
                    type="button"
                    onClick={() => setShowEditPassword(!showEditPassword)}
                    className="absolute right-3 top-1/2 -translate-y-1/2 text-gray-400 hover:text-gray-600 transition-colors"
                  >
                    {showEditPassword ? <EyeOff size={16} /> : <Eye size={16} />}
                  </button>
                </div>
              </div>

              <div>
                <Label htmlFor="edit-role">Role</Label>
                <select
                  id="edit-role"
                  name="role"
                  value={editedUser.role}
                  onChange={handleEditedUserChange}
                  className="flex h-10 w-full rounded-md border border-input bg-background px-3 py-2 text-sm ring-offset-background file:border-0 file:bg-transparent file:text-sm file:font-medium placeholder:text-muted-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 disabled:cursor-not-allowed disabled:opacity-50"
                >
                  {roles.map((role) => (
                    <option key={role} value={role}>
                      {role}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <Label htmlFor="edit-department">Department</Label>
                <select
                  id="edit-department"
                  name="department"
                  value={editedUser.department}
                  onChange={handleEditedUserChange}
                  className="flex h-10 w-full rounded-md border border-input bg-background px-3 py-2 text-sm ring-offset-background file:border-0 file:bg-transparent file:text-sm file:font-medium placeholder:text-muted-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 disabled:cursor-not-allowed disabled:opacity-50"
                >
                  {departments.map((dept) => (
                    <option key={dept} value={dept}>
                      {dept}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <Label htmlFor="edit-status">Status</Label>
                <select
                  id="edit-status"
                  name="status"
                  value={editedUser.status}
                  onChange={handleEditedUserChange}
                  className="flex h-10 w-full rounded-md border border-input bg-background px-3 py-2 text-sm ring-offset-background file:border-0 file:bg-transparent file:text-sm file:font-medium placeholder:text-muted-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 disabled:cursor-not-allowed disabled:opacity-50"
                >
                  {statuses.map((status) => (
                    <option key={status} value={status}>
                      {status}
                    </option>
                  ))}
                </select>
              </div>

              <div className="md:col-span-3 mt-4">
                <h3 className="text-lg font-semibold mb-2">Permissions</h3>
                <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 gap-4">
                  {Object.keys(editedUser.permissions || {}).map((screenId) => (
                    <Card key={screenId} className="p-3">
                      <CardTitle className="text-md mb-2 capitalize">{screenId.replace('-', ' ')}</CardTitle>
                      <div className="flex flex-col space-y-1">
                        {Object.keys((editedUser.permissions as PermissionMap)?.[screenId as keyof PermissionMap] || {}).map((permType) => (
                          <div key={permType} className="flex items-center space-x-2">
                            <input
                              type="checkbox"
                              id={`${screenId}-${permType}`}
                              checked={
                                (editedUser.permissions as PermissionMap)?.[screenId as keyof PermissionMap]?.[permType as keyof PermissionTriplet] || false
                              }
                              onChange={(e) =>
                                handlePermissionChange(
                                  screenId as keyof PermissionMap,
                                  permType as keyof PermissionTriplet,
                                  e.target.checked,
                                )
                              }
                              className="h-4 w-4 text-primary focus:ring-primary border-gray-300 rounded"
                            />
                            <Label htmlFor={`${screenId}-${permType}`} className="capitalize">
                              {permType}
                            </Label>
                          </div>
                        ))}
                      </div>
                    </Card>
                  ))}
                </div>
              </div>

              {editError && <p className="text-red-500 text-sm mt-2 col-span-full">{editError}</p>}

              <div className="md:col-span-3 flex justify-end space-x-2 mt-4">
                <Button type="button" variant="outline" onClick={handleCancelEdit}>
                  <XCircle className="w-4 h-4 mr-2" /> Cancel
                </Button>
                <Button type="button" onClick={handleSaveEdit}>
                  <Save className="w-4 h-4 mr-2" /> Save Changes
                </Button>
              </div>
            </form>
          </CardContent>
        </Card>
      )}
    </div>
  );
};

export default UserManagement;
