// Login Page — uses useAuth hook for authentication
// Icons: @qms/icons (lucide-react based, ISC license)
import { useState } from 'react';
import {
  Container,
  Paper,
  TextInput,
  PasswordInput,
  Button,
  Title,
  Stack,
  Alert,
  Group,
} from '@mantine/core';
import { useTranslation } from 'react-i18next';
import { useAuth } from '@/hooks/useAuth';
import { LoginIcon, LockIcon, AlertIcon } from '@qms/icons';

export default function LoginPage() {
  const { t } = useTranslation('auth');
  const { login } = useAuth();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);

    // Custom validation (noValidate on form disables browser HTML5 validation)
    if (!email) { setError(t('login.emailRequired')); return; }
    if (!/\S+@\S+\.\S+/.test(email)) { setError(t('login.emailInvalid')); return; }
    if (!password) { setError(t('login.passwordRequired')); return; }
    if (password.length < 8) { setError(t('login.passwordMinLength')); return; }

    setLoading(true);
    try {
      await login(email, password);
    } catch (err: any) {
      setError(err?.message || t('login.invalidCredentials'));
    } finally {
      setLoading(false);
    }
  };

  return (
    <Container size={420}>
      <Title order={2} ta="center" mb="lg">
        {t('login.title')}
      </Title>

      {error && (
        <Alert color="red" mb="md" icon={<AlertIcon size={16} />}>
          {error}
        </Alert>
      )}

      <form onSubmit={handleSubmit} noValidate>
        <Stack gap="md">
          <TextInput
            label={t('login.emailLabel')}
            placeholder={t('login.emailPlaceholder')}
            value={email}
            onChange={(e) => setEmail(e.currentTarget.value)}
            type="email"
            leftSection={<LoginIcon size={16} />}
          />
          <PasswordInput
            label={t('login.passwordLabel')}
            placeholder={t('login.passwordPlaceholder')}
            value={password}
            onChange={(e) => setPassword(e.currentTarget.value)}
            leftSection={<LockIcon size={16} />}
          />
          <Button type="submit" loading={loading} fullWidth>
            {t('login.button')}
          </Button>
        </Stack>
      </form>
    </Container>
  );
}
