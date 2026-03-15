'use client';

import { Page, Layout, Card, Text, BlockStack, Button, InlineStack, Badge, DataTable } from '@shopify/polaris';
import { useEffect, useState } from 'react';

// Interfaces
interface PlatformAccount {
  id: string;
  platform: string;
  accountId: string;
  connectedAt: string;
}

interface StoreData {
  id: string;
  shopDomain: string;
  name: string;
  currency: string;
  platformAccounts: PlatformAccount[];
}

interface KPIMetrics {
  spend: string;
  revenue: string;
  roas: string;
  sales: string;
}

export default function DashboardPage() {
  const [store, setStore] = useState<StoreData | null>(null);
  const [loading, setLoading] = useState(true);

  // Mock KPIs
  const metrics: KPIMetrics = {
    spend: '$4,250.00',
    revenue: '$12,800.00',
    roas: '3.01x',
    sales: '142',
  };

  useEffect(() => {
    async function fetchStore() {
        try {
            const res = await fetch('/api/store');
            if (res.ok) {
                const data = await res.json();
                setStore(data);
            }
        } catch (e) {
            console.error(e);
        } finally {
            setLoading(false);
        }
    }
    fetchStore();
  }, []);

  if (loading) return <Page><p>Loading Dashboard...</p></Page>;

  if (!store) {
    return (
        <Page>
            <Card>
                <BlockStack gap="400" align="center">
                    <Text variant="headingXl" as="h2">Authentication Error</Text>
                    <Text as="p">We could not verify your Shopify session. Please reload the app.</Text>
                </BlockStack>
            </Card>
        </Page>
    );
  }

  // Helper to check if a platform is connected
  const isConnected = (platform: string) => store.platformAccounts.some(p => p.platform === platform);

  return (
    <Page title="Anti-Gravity PNL Dashboard">
      <Layout>
        <Layout.Section>
          <Card>
            <BlockStack gap="400">
              <InlineStack align="space-between">
                  <Text variant="headingLg" as="h2">{store.name} Overview</Text>
                  <Badge tone="success">Active</Badge>
              </InlineStack>
              <Text as="p" tone="subdued">{store.shopDomain} • {store.currency}</Text>
            </BlockStack>
          </Card>
        </Layout.Section>

        {/* Global KPIs */}
        <Layout.Section variant="oneHalf">
            {/* Split layout in real app, simplified for scaffold */}
            <Card>
                <BlockStack gap="200">
                    <Text variant="headingSm" as="h3">Total Ad Spend</Text>
                    <Text variant="heading3xl" as="h1">{metrics.spend}</Text>
                </BlockStack>
            </Card>
        </Layout.Section>
        <Layout.Section variant="oneHalf">
            <Card>
                <BlockStack gap="200">
                    <Text variant="headingSm" as="h3">Return on Ad Spend (ROAS)</Text>
                    <Text variant="heading3xl" as="h1">{metrics.roas}</Text>
                </BlockStack>
            </Card>
        </Layout.Section>

        {/* Ad Platform Connections */}
        <Layout.Section>
          <Card>
            <BlockStack gap="400">
              <Text variant="headingMd" as="h2">Platform Integrations</Text>
              
              <DataTable
                columnContentTypes={['text', 'text', 'text']}
                headings={['Platform', 'Status', 'Action']}
                rows={[
                  ['Meta Ads', 
                    isConnected('meta') ? <Badge tone="success">Connected</Badge> : <Badge>Not Connected</Badge>, 
                    <Button url="/api/platform/connect/meta" disabled={isConnected('meta')}>Connect Meta</Button>
                  ],
                  ['Google Ads', 
                    isConnected('google') ? <Badge tone="success">Connected</Badge> : <Badge>Not Connected</Badge>, 
                    <Button url="/api/platform/connect/google" disabled={isConnected('google')}>Connect Google</Button>
                  ],
                  ['TikTok Ads', 
                    isConnected('tiktok') ? <Badge tone="success">Connected</Badge> : <Badge>Not Connected</Badge>, 
                    <Button url="/api/platform/connect/tiktok" disabled={isConnected('tiktok')}>Connect TikTok</Button>
                  ],
                  ['Snapchat Ads', 
                    isConnected('snapchat') ? <Badge tone="success">Connected</Badge> : <Badge>Not Connected</Badge>, 
                    <Button url="/api/platform/connect/snapchat" disabled={isConnected('snapchat')}>Connect Snapchat</Button>
                  ]
                ]}
              />
            </BlockStack>
          </Card>
        </Layout.Section>
      </Layout>
    </Page>
  );
}
