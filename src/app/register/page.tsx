import { Suspense } from 'react';
import { AuthEntry } from '@/components/auth/auth-entry';

export default function RegisterPage() {
  return (
    <Suspense>
      <AuthEntry mode="register" />
    </Suspense>
  );
}
