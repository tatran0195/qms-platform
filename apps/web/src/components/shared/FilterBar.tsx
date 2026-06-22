// FilterBar — reusable filter component for list pages
// Works with nuqs-backed page state — values come from URL, changes write to URL
import { Group, Select, TextInput, Button, Stack, Collapse } from '@mantine/core';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';

export interface FilterOption {
  value: string;
  label: string;
}

export interface FilterField {
  key: string;
  label: string;
  type: 'select' | 'text' | 'date';
  options?: FilterOption[];
  placeholder?: string;
}

interface FilterBarProps {
  fields: FilterField[];
  /** Current filter values — typically from nuqs useQueryStates */
  values: Record<string, string>;
  /** Called with partial update when a single filter changes */
  onChange: (updates: Record<string, string | null>) => void;
  /** Called when user clicks Reset — should clear all filters */
  onReset: () => void;
}

export function FilterBar({ fields, values, onChange, onReset }: FilterBarProps) {
  const { t } = useTranslation('common');
  const [expanded, setExpanded] = useState(false);
  const visibleFields = fields.slice(0, 2);
  const moreFields = fields.slice(2);

  const handleChange = (key: string, value: string | null) => {
    // Pass null for cleared selects (nuqs will remove the param)
    onChange({ [key]: value || null });
  };

  return (
    <Stack gap="xs">
      <Group gap="sm" align="flex-end">
        {visibleFields.map((field) => (
          <div key={field.key} style={{ minWidth: 180 }}>
            {field.type === 'select' ? (
              <Select
                label={field.label}
                placeholder={field.placeholder || 'All'}
                data={field.options || []}
                value={values[field.key] || null}
                onChange={(v) => handleChange(field.key, v)}
                clearable
              />
            ) : (
              <TextInput
                label={field.label}
                placeholder={field.placeholder || 'Search...'}
                value={values[field.key] || ''}
                onChange={(e) => handleChange(field.key, e.currentTarget.value)}
              />
            )}
          </div>
        ))}
        {moreFields.length > 0 && (
          <Button variant="subtle" size="sm" onClick={() => setExpanded(!expanded)}>
            {expanded ? t('actions.lessFilters') : t('actions.moreFilters')}
          </Button>
        )}
        <Button variant="default" size="sm" onClick={onReset}>
          {t('actions.reset')}
        </Button>
      </Group>

      <Collapse in={expanded}>
        <Group gap="sm" align="flex-end">
          {moreFields.map((field) => (
            <div key={field.key} style={{ minWidth: 180 }}>
              {field.type === 'select' ? (
                <Select
                  label={field.label}
                  placeholder={field.placeholder || 'All'}
                  data={field.options || []}
                  value={values[field.key] || null}
                  onChange={(v) => handleChange(field.key, v)}
                  clearable
                />
              ) : (
                <TextInput
                  label={field.label}
                  placeholder={field.placeholder || 'Search...'}
                  value={values[field.key] || ''}
                  onChange={(e) => handleChange(field.key, e.currentTarget.value)}
                />
              )}
            </div>
          ))}
        </Group>
      </Collapse>
    </Stack>
  );
}
