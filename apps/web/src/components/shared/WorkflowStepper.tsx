// WorkflowStepper — visual workflow state indicator with transition actions
import { Stepper, Group, Button, Text, Badge, Stack, Paper } from '@mantine/core';
import { useTranslation } from 'react-i18next';

export interface WorkflowStep {
  name: string;
  label: string;
  isFinal: boolean;
}

export interface WorkflowTransition {
  name: string;
  label: string;
  from: string[];
  to: string;
}

interface WorkflowStepperProps {
  steps: WorkflowStep[];
  transitions: WorkflowTransition[];
  currentState: string;
  onTransition: (transitionName: string) => void;
  loading?: boolean;
}

export function WorkflowStepper({
  steps,
  transitions,
  currentState,
  onTransition,
  loading,
}: WorkflowStepperProps) {
  const { t } = useTranslation('common');
  const currentIndex = steps.findIndex((s) => s.name === currentState);
  const availableTransitions = transitions.filter((tr) => tr.from.includes(currentState));

  return (
    <Stack gap="md">
      <Stepper active={currentIndex} orientation="horizontal">
        {steps.map((step, index) => (
          <Stepper.Step
            key={step.name}
            label={step.label}
            state={
              index < currentIndex
                ? 'stepCompleted'
                : index === currentIndex
                  ? 'stepProgress'
                  : 'stepInactive'
            }
          />
        ))}
      </Stepper>

      {availableTransitions.length > 0 && (
        <Paper p="md" withBorder>
          <Text size="sm" fw={500} mb="xs">
            {t('actions.submit')}
          </Text>
          <Group gap="xs">
            {availableTransitions.map((tr) => (
              <Button
                key={tr.name}
                size="xs"
                variant="light"
                onClick={() => onTransition(tr.name)}
                loading={loading}
              >
                {tr.label}
              </Button>
            ))}
          </Group>
        </Paper>
      )}

      {steps[currentIndex]?.isFinal && (
        <Group>
          <Badge color="green" size="lg" variant="light">
            {t('status.completed')}
          </Badge>
        </Group>
      )}
    </Stack>
  );
}
