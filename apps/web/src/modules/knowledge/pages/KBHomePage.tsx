// Knowledge Base Home Page — search, categories, article list
// Search + page persisted in URL via nuqs
// Icons: @qms/icons (lucide-react based)
import {
  Title,
  Stack,
  Group,
  Button,
  TextInput,
  Paper,
  Text,
  SimpleGrid,
} from '@mantine/core';
import { useTranslation } from 'react-i18next';
import { useQueryStates } from 'nuqs';
import { pageParser, searchParser } from '@/search-params/parsers';
import { useArticles, useKbCategories } from '@/hooks/useKnowledge';
import { StatusBadge } from '@/components/shared/StatusBadge';
import { CreateIcon, SearchIcon2, KnowledgeIcon, BookmarkIcon, TagIcon } from '@qms/icons';

export default function KBHomePage() {
  const { t } = useTranslation('knowledge');
  const { t: tc } = useTranslation('common');

  const [filters, setFilters] = useQueryStates({
    page: pageParser,
    search: searchParser,
  });

  const { data, isLoading } = useArticles({
    search: filters.search || undefined,
    page: filters.page,
    pageSize: 20,
  });

  const { data: categoriesData } = useKbCategories();
  const articles = (data as any)?.data?.items || [];
  const total = (data as any)?.data?.total || 0;
  const categories = (categoriesData as any)?.data || [];

  return (
    <Stack gap="md">
      <Group justify="space-between">
        <Title order={2}>
          <Group gap="sm">
            <KnowledgeIcon size={28} />
            {t('home.title')}
          </Group>
        </Title>
        <Button leftSection={<CreateIcon size={16} />}>
          {t('home.newArticle')}
        </Button>
      </Group>

      <Group grow>
        <TextInput
          placeholder={t('home.searchPlaceholder')}
          value={filters.search || ''}
          onChange={(e) => setFilters({ search: e.currentTarget.value, page: 1 })}
          leftSection={<SearchIcon2 size={16} />}
        />
      </Group>

      {categories.length > 0 && (
        <SimpleGrid cols={{ base: 2, sm: 3, md: 4 }}>
          {categories.map((cat: any) => (
            <Paper key={cat.id} p="sm" withBorder style={{ cursor: 'pointer' }}>
              <Group gap="sm">
                <BookmarkIcon size={18} />
                <div>
                  <Text size="sm" fw={500}>{cat.name}</Text>
                  <Text size="xs" c="dimmed">{cat.articleCount || 0} articles</Text>
                </div>
              </Group>
            </Paper>
          ))}
        </SimpleGrid>
      )}

      <Stack gap="sm">
        {isLoading ? (
          <Text c="dimmed" ta="center" py="xl">{tc('actions.loading')}</Text>
        ) : articles.length === 0 ? (
          <Text c="dimmed" ta="center" py="xl">{t('home.noArticles')}</Text>
        ) : (
          articles.map((article: any) => (
            <Paper key={article.id} p="md" withBorder style={{ cursor: 'pointer' }}>
              <Group justify="space-between">
                <div>
                  <Text fw={500}>{article.title}</Text>
                  <Group gap="sm" mt={4}>
                    {article.category && (
                      <Group gap={4}>
                        <TagIcon size={12} />
                        <Text size="xs" c="dimmed">{article.category}</Text>
                      </Group>
                    )}
                    {article.status && <StatusBadge status={article.status} size="xs" />}
                  </Group>
                </div>
                <Text size="xs" c="dimmed">{t('home.views')}: {article.views || 0}</Text>
              </Group>
            </Paper>
          ))
        )}
      </Stack>
    </Stack>
  );
}
