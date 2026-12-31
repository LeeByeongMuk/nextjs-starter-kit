'use client';

import { palette } from '@frontend-kit/tokens';
import { createTheme, ThemeProvider } from '@mui/material/styles';
import type { ReactNode } from 'react';

function colorScheme(colors: (typeof palette)[keyof typeof palette]) {
  return {
    palette: {
      primary: { main: colors.accent, contrastText: colors.inverse },
      error: { main: colors.danger, contrastText: colors.inverse },
      background: { default: colors.paper, paper: colors.surface },
      text: { primary: colors.ink, secondary: colors.muted },
      divider: colors.line,
    },
  };
}

const theme = createTheme({
  cssVariables: { colorSchemeSelector: 'media' },
  colorSchemes: {
    light: colorScheme(palette.light),
    dark: colorScheme(palette.dark),
  },
  typography: {
    fontFamily: 'var(--font-sans)',
    button: {
      textTransform: 'none',
      fontWeight: 600,
      letterSpacing: 'inherit',
    },
  },
});

/** 브라우저 설정을 따르며 테마 선택을 별도로 저장하지 않는다. */
export default function MaterialProvider({
  children,
}: {
  children: ReactNode;
}) {
  return (
    <ThemeProvider theme={theme} storageManager={null}>
      {children}
    </ThemeProvider>
  );
}
