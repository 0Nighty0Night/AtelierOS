import { Suspense } from 'react';
import { AuthEntry } from '@/components/auth/auth-entry';

export default function LoginPage() {
  return (
    <Suspense>
      <AuthEntry mode="login" />
    </Suspense>
  );
}
