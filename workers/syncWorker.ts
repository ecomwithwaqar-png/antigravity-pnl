import { Queue, Worker, Job } from 'bullmq';
import IORedis from 'ioredis';
import prisma from '../src/lib/prisma';

const redisConnection = new IORedis(process.env.REDIS_URL || 'redis://localhost:6379', {
    maxRetriesPerRequest: null,
});

export const metricsQueue = new Queue('metrics-sync', { connection: redisConnection });

// Set up repeatable job (runs every 15 minutes)
export async function scheduleRegularSync() {
    await metricsQueue.add('sync-all-stores', {}, {
        repeat: { pattern: '*/15 * * * *' } // Every 15 mins cron
    });
    console.log('Scheduled 15-minute global sync job');
}

// Function to immediately queue a single store for syncing (e.g. right after connecting)
export async function queueStoreSync(storeId: string, platform?: string) {
    await metricsQueue.add('sync-single-store', { storeId, platform });
}

// ----------------------------------------------------------------------------
// The Worker
// ----------------------------------------------------------------------------
export const syncWorker = new Worker('metrics-sync', async (job: Job) => {
    
    console.log(`[Worker] Started job ${job.id} - ${job.name}`);
    
    if (job.name === 'sync-all-stores') {
        const activeStores = await prisma.store.findMany({
            where: { isActive: true },
            select: { id: true }
        });
        
        // Fan out: queue individual jobs for each store so they process in parallel and retry independently
        for (const store of activeStores) {
            await queueStoreSync(store.id);
        }
        return { queuedStores: activeStores.length };
    }
    
    if (job.name === 'sync-single-store') {
        const { storeId, platform } = job.data;
        
        const query: any = { storeId: storeId };
        if (platform) query.platform = platform;
        
        const accounts = await prisma.platformAccount.findMany({
            where: query
        });
        
        if (accounts.length === 0) {
            return { message: 'No accounts to sync' };
        }
        
        // Loop through connected accounts and sync (Mocking the fetch logic here)
        for (const account of accounts) {
            console.log(`[Worker] Syncing ${account.platform} for store ${storeId}...`);
            
            // In a real app, we'd import services e.g., await syncMetaAds(account.accessToken, account.accountId)
            // Example of inserting mock AdMetrics:
            /*
            await prisma.adMetric.upsert({
                where: { ... },
                update: { spend: 50.00, roas: 2.5 },
                create: { ... }
            });
            */
            
            await new Promise(resolve => setTimeout(resolve, 500)); // Mock delay
        }
        
        return { syncedPlatforms: accounts.map(a => a.platform) };
    }

}, { connection: redisConnection });

syncWorker.on('completed', job => {
  console.log(`[Worker] Job ${job.id} has completed!`);
});

syncWorker.on('failed', (job, err) => {
  console.log(`[Worker] Job ${job?.id} has failed with ${err.message}`);
});
