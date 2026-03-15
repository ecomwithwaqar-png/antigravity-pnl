import { NextResponse } from 'next/server';
import { queueStoreSync } from '../../../../../workers/syncWorker';
import { getSession } from '@/lib/session';

export async function POST() {
    const session = await getSession();

    if (!session.isLoggedIn || !session.storeId) {
        return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }

    try {
        // Enforce instant sync for the current store
        await queueStoreSync(session.storeId);
        
        return NextResponse.json({ success: true, message: 'Sync job queued successfully' });
    } catch (error) {
        console.error('Failed to queue sync job:', error);
        return NextResponse.json({ error: 'Failed to trigger sync' }, { status: 500 });
    }
}
