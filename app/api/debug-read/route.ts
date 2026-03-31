import { NextResponse } from 'next/server';
import fs from 'fs';
import path from 'path';

export async function GET() {
    const logPath = '/tmp/engine_debug.log';
    try {
        if (!fs.existsSync(logPath)) {
            return NextResponse.json({ message: 'Log file not found' });
        }
        const content = fs.readFileSync(logPath, 'utf8');
        return new NextResponse(content, {
            headers: { 'Content-Type': 'text/plain' }
        });
    } catch (e: any) {
        return NextResponse.json({ error: e.message }, { status: 500 });
    }
}
