'use client';

import { AppProvider } from '@shopify/polaris';
import enTranslations from '@shopify/polaris/locales/en.json';
import '@shopify/polaris/build/esm/styles.css';
// import { Provider as AppBridgeProvider } from '@shopify/app-bridge-react';

export default function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <html lang="en">
      <body>
        <AppProvider i18n={enTranslations}>
            {/* If using standard App Bridge v3 React, wrap here. But Shopify App Bridge App router handles this differently usually */}
            {children}
        </AppProvider>
      </body>
    </html>
  );
}
