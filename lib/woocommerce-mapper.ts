/**
 * WooCommerce to WhatsApp Variable Mapper
 * 
 * Maps fields from a WooCommerce webhook payload (e.g. order.created)
 * based on predefined template structures. 
 */

export function mapWooCommercePayloadToTemplate(eventType: string, payload: any, storeName?: string): string[] {
    const variables: string[] = [];

    // Safe fallbacks for missing data
    const customerName = payload.billing?.first_name || 'Customer';
    const orderId = payload.id?.toString() || '';
    const orderTotal = payload.total || '0.00';

    // Create an items list (e.g. 1x Product A, 2x Product B)
    let itemsList = '';
    if (payload.line_items && Array.isArray(payload.line_items)) {
        itemsList = payload.line_items.map((item: any) => `${item.quantity}x ${item.name}`).join(', ');
    }

    const shippingAddress = payload.shipping?.address_1
        ? `${payload.shipping.address_1}, ${payload.shipping.city}`
        : 'Your Address';

    // Different event types will require different variables depending on the approved Meta template
    switch (eventType) {
        case 'order.created':
        case 'order.updated':
            // E.g. Hello {{1}}! Your order #{{2}} has been confirmed. Items: {{3}}, Total: {{4}}, Delivery: {{5}}, Store: {{6}}
            // (Assuming positional arguments matching the sequence)
            variables.push(customerName);
            variables.push(orderId);
            variables.push(itemsList);
            variables.push(orderTotal);
            variables.push(shippingAddress);
            variables.push(storeName || 'Our Store');
            break;

        case 'order.shipped':
            // e.g. Hi {{1}}, order #{{2}} shipped via {{3}} tracking {{4}} link {{5}} estimated {{6}} store {{7}}
            variables.push(customerName);
            variables.push(orderId);

            // Extract tracking info if using standard WC Shipment Tracking plugin
            const tracking = extractTrackingInfo(payload);
            variables.push(tracking.provider || 'Courier');
            variables.push(tracking.number || 'N/A');
            variables.push(tracking.url || 'N/A');
            variables.push('Soon'); // Estimated date
            variables.push(storeName || 'Our Store');
            break;

        default:
            // Generic fallback - just pass name and ID
            variables.push(customerName);
            variables.push(orderId);
            break;
    }

    return variables;
}

// Helper to extract tracking from meta_data if possible
function extractTrackingInfo(payload: any) {
    let provider = '';
    let number = '';
    let url = '';

    if (payload.meta_data && Array.isArray(payload.meta_data)) {
        // Look for common tracking plugins metadata keys
        const trackingMeta = payload.meta_data.find((m: any) => m.key === '_wc_shipment_tracking_items');
        if (trackingMeta && trackingMeta.value && trackingMeta.value.length > 0) {
            const track = trackingMeta.value[0];
            provider = track.tracking_provider || '';
            number = track.tracking_number || '';
            url = track.formatted_tracking_link || '';
        }
    }
    return { provider, number, url };
}
