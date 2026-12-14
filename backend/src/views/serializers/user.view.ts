import { User } from '@prisma/client';

export const userView = (u: User) => ({
  id: u.id,
  name: u.name,
  email: u.email,
  phone: u.phone,
  role: u.role,
  isActive: u.isActive,
  createdAt: u.createdAt,
});
export const userRef = (u: Pick<User, 'id' | 'name' | 'email'>) => ({ id: u.id, name: u.name, email: u.email });
