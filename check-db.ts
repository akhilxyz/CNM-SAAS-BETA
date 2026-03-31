import { db } from './lib/db/drizzle';
import { evolutionInstances } from './lib/db/schema';

async function check() {
    const instances = await db.select({
        id: evolutionInstances.id,
        name: evolutionInstances.instanceName,
        metaAppId: evolutionInstances.metaAppId,
        metaBusinessId: evolutionInstances.metaBusinessId
    }).from(evolutionInstances).limit(5);
    console.log(instances);
    process.exit(0);
}
check();
