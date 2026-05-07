import { db } from '@vercel/postgres';
import { NextResponse } from 'next/server';
import { OrderData } from '@/types';

export async function GET(request: Request) {
  const client = await db.connect();
  try {
    const { searchParams } = new URL(request.url);
    const externalCode = searchParams.get('externalCode');
    const receiverName = searchParams.get('receiverName');

    // Base query
    let query = 'SELECT * FROM orders WHERE 1=1';
    const params: any[] = [];

    if (externalCode) {
      params.push(`%${externalCode}%`);
      query += ` AND external_code ILIKE $${params.length}`;
    }
    if (receiverName) {
      params.push(`%${receiverName}%`);
      query += ` AND receiver_name ILIKE $${params.length}`;
    }

    query += ' ORDER BY created_at DESC';
    const { rows } = await client.query(query, params);
    
    // Map database fields back to camelCase
    const formattedRows = rows.map(row => ({
      id: row.id,
      externalCode: row.external_code,
      senderName: row.sender_name,
      senderPhone: row.sender_phone,
      senderAddress: row.sender_address,
      receiverName: row.receiver_name,
      receiverPhone: row.receiver_phone,
      receiverAddress: row.receiver_address,
      weight: parseFloat(row.weight),
      quantity: parseInt(row.quantity),
      temperatureLayer: row.temperature_layer,
      remarks: row.remarks,
      createdAt: row.created_at,
    }));

    return NextResponse.json(formattedRows);
  } catch (error) {
    console.error('Database error:', error);
    return NextResponse.json({ error: 'Failed to fetch orders' }, { status: 500 });
  } finally {
    client.release();
  }
}

export async function POST(request: Request) {
  const client = await db.connect();
  try {
    const newOrders: OrderData[] = await request.json();
    
    // 1. Ensure table exists
    await client.sql`
      CREATE TABLE IF NOT EXISTS orders (
        id UUID PRIMARY KEY,
        external_code TEXT,
        sender_name TEXT NOT NULL,
        sender_phone TEXT NOT NULL,
        sender_address TEXT NOT NULL,
        receiver_name TEXT NOT NULL,
        receiver_phone TEXT NOT NULL,
        receiver_address TEXT NOT NULL,
        weight NUMERIC NOT NULL,
        quantity INTEGER NOT NULL,
        temperature_layer TEXT NOT NULL,
        remarks TEXT,
        created_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP
      );
    `;

    let successCount = 0;
    let failCount = 0;

    for (const order of newOrders) {
      try {
        // External code duplicate check
        if (order.externalCode) {
          const { rowCount } = await client.query(
            'SELECT 1 FROM orders WHERE external_code = $1',
            [order.externalCode]
          );
          if (rowCount && rowCount > 0) {
            failCount++;
            continue;
          }
        }

        await client.query(
          `INSERT INTO orders (
            id, external_code, sender_name, sender_phone, sender_address, 
            receiver_name, receiver_phone, receiver_address, 
            weight, quantity, temperature_layer, remarks
          ) VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12)`,
          [
            order.id, order.externalCode, order.senderName, order.senderPhone, order.senderAddress,
            order.receiverName, order.receiverPhone, order.receiverAddress,
            order.weight, order.quantity, order.temperatureLayer, order.remarks
          ]
        );
        successCount++;
      } catch (err) {
        console.error('Failed to insert order:', err);
        failCount++;
      }
    }

    return NextResponse.json({ success: true, successCount, failCount });
  } catch (error) {
    console.error('POST error:', error);
    return NextResponse.json({ error: 'Database transaction failed' }, { status: 500 });
  } finally {
    client.release();
  }
}
