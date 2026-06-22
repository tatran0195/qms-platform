import { createTheme } from '@mantine/core';

export const theme = createTheme({
  primaryColor: 'blue',
  primaryShade: 7,
  fontFamily: 'Inter, system-ui, -apple-system, sans-serif',
  fontFamilyMonospace: 'Fira Code, JetBrains Mono, monospace',
  headings: { fontFamily: 'Inter, system-ui, -apple-system, sans-serif' },
  colors: {
    brand: [
      '#eef3ff',
      '#dce4f5',
      '#b8c9eb',
      '#91addf',
      '#6e94d6',
      '#5883d0',
      '#4b79cc',
      '#3e66b8',
      '#365aa6',
      '#2c4d94',
    ],
  },
  components: {
    Badge: {
      defaultProps: {
        radius: 'sm',
        size: 'sm',
      },
    },
    Button: {
      defaultProps: {
        radius: 'md',
      },
    },
    TextInput: {
      defaultProps: {
        radius: 'md',
      },
    },
    Select: {
      defaultProps: {
        radius: 'md',
      },
    },
  },
});
