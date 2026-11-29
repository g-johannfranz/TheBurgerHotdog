import {
    INITIAL_INGREDIENTS,
    INITIAL_MENU_ITEMS,
    INITIAL_ORDERS,
} from "./mockStoreData";

export const ADMIN_INGREDIENTS = INITIAL_INGREDIENTS.map((item) => ({
    ...item,
    batchNumber: `BATCH-${item.id.replace("ING-", "")}-26`,
}));

export const ADMIN_MENU_ITEMS = INITIAL_MENU_ITEMS.map((item) => ({
    ...item,
    active: true,
}));

export const ADMIN_ORDERS = [
    ...INITIAL_ORDERS,
    {
        id: "ORD-1039",
        timeReceived: "6:34 PM",
        date: "2026-11-29",
        diningMode: "Take-Out",
        paymentMethod: "HitPay",
        paymentStatus: "Paid",
        status: "Completed",
        total: 318,
        customerName: "Paolo Mendoza",
        customerPhone: "09178882211",
        customerEmail: "paolo.m@email.com",
        smsStatus: "Sent",
        emailStatus: "Sent",
        items: [
            { name: "Burger & Fries Combo", qty: 2, unitPrice: 159, notes: "" },
        ],
    },
    {
        id: "ORD-1038",
        timeReceived: "6:12 PM",
        date: "2026-11-29",
        diningMode: "Dine-In",
        paymentMethod: "Cash",
        paymentStatus: "Refunded",
        status: "Cancelled",
        total: 165,
        customerName: "Clarissa Tan",
        customerPhone: "09184443322",
        customerEmail: "",
        smsStatus: "Sent",
        emailStatus: "Not Requested",
        cancelReason: "Bacon ran out before preparation",
        items: [
            { name: "Smoky Bacon Burger", qty: 1, unitPrice: 165, notes: "" },
        ],
    },
];

export const SALES_ANALYTICS_BY_PERIOD = {
    Today: [
        { label: "10 AM", sales: 980, orders: 7 },
        { label: "12 PM", sales: 2450, orders: 16 },
        { label: "2 PM", sales: 1620, orders: 11 },
        { label: "4 PM", sales: 1890, orders: 13 },
        { label: "6 PM", sales: 3140, orders: 21 },
        { label: "8 PM", sales: 2210, orders: 14 },
    ],
    "This Week": [
        { label: "Mon", sales: 8450, orders: 56 },
        { label: "Tue", sales: 9120, orders: 61 },
        { label: "Wed", sales: 8890, orders: 58 },
        { label: "Thu", sales: 10340, orders: 69 },
        { label: "Fri", sales: 13850, orders: 91 },
        { label: "Sat", sales: 15420, orders: 102 },
        { label: "Sun", sales: 12290, orders: 82 },
    ],
    "This Month": [
        { label: "Week 1", sales: 68400, orders: 452 },
        { label: "Week 2", sales: 74250, orders: 489 },
        { label: "Week 3", sales: 71900, orders: 471 },
        { label: "Week 4", sales: 78360, orders: 519 },
    ],
};

export const TOP_SELLING_ITEMS = [
    {
        name: "Classic Beef Burger",
        category: "Burgers",
        sold: 148,
        revenue: 14652,
    },
    {
        name: "Burger & Fries Combo",
        category: "Combos",
        sold: 119,
        revenue: 18921,
    },
    {
        name: "Classic Chili Hotdog",
        category: "Hotdogs",
        sold: 104,
        revenue: 9256,
    },
    {
        name: "Cheesy Overload Hotdog",
        category: "Hotdogs",
        sold: 88,
        revenue: 10120,
    },
    { name: "Crispy Golden Fries", category: "Sides", sold: 95, revenue: 5225 },
    { name: "Chilled Iced Cola", category: "Drinks", sold: 112, revenue: 5040 },
];

export const INITIAL_EMPLOYEES = [
    {
        id: "EMP-101",
        fullName: "Alex Rivera",
        email: "employee@theburgerhotdog.com",
        phone: "09171112233",
        station: "Counter 1",
        active: true,
        lastLogin: "Nov 29, 2026 · 6:05 PM",
    },
    {
        id: "EMP-102",
        fullName: "Bianca Morales",
        email: "bianca.m@theburgerhotdog.com",
        phone: "09172223344",
        station: "Counter 2",
        active: true,
        lastLogin: "Nov 29, 2026 · 1:00 PM",
    },
    {
        id: "EMP-103",
        fullName: "Carlos Mendoza",
        email: "carlos.m@theburgerhotdog.com",
        phone: "09173334455",
        station: "Kitchen & Stock",
        active: false,
        lastLogin: "Nov 25, 2026 · 8:40 PM",
    },
];

export const INITIAL_ADMIN_PROFILES = [
    {
        id: "ADM-001",
        fullName: "Jordan Santos",
        email: "admin@theburgerhotdog.com",
        idType: "National ID",
        idNumber: "4829-1920-8831",
        enrolledDate: "Oct 12, 2026",
        faceEnrolled: true,
        status: "Verified",
    },
];

export const INITIAL_VERIFICATION_LOGS = [
    {
        id: "LOG-504",
        timestamp: "Nov 29, 2026 · 7:45 PM",
        adminId: "ADM-001",
        adminName: "Jordan Santos",
        idResult: "Passed",
        faceResult: "Matched (98.6%)",
        device: "Chrome on Windows · Main Office PC",
    },
    {
        id: "LOG-503",
        timestamp: "Nov 28, 2026 · 9:12 AM",
        adminId: "ADM-001",
        adminName: "Jordan Santos",
        idResult: "Passed",
        faceResult: "Matched (97.9%)",
        device: "Chrome on Windows · Main Office PC",
    },
    {
        id: "LOG-502",
        timestamp: "Nov 27, 2026 · 4:20 PM",
        adminId: "ADM-001",
        adminName: "Jordan Santos",
        idResult: "Failed (Blurry photo)",
        faceResult: "Not Reached",
        device: "Safari on iPad · Store Tablet",
    },
];

export const INITIAL_STOCK_ADJUSTMENTS = [
    {
        id: "ADJ-102",
        timestamp: "Nov 29, 2026 · 5:30 PM",
        ingredientName: "Burger Buns",
        change: "+24 pcs",
        reason: "Afternoon supplier delivery",
        by: "Jordan Santos",
    },
    {
        id: "ADJ-101",
        timestamp: "Nov 29, 2026 · 2:15 PM",
        ingredientName: "Fresh Lettuce",
        change: "-3 portions",
        reason: "Damaged leaves removed during prep",
        by: "Jordan Santos",
    },
];

export const INITIAL_INTEGRATIONS = {
    hitpay: {
        enabled: true,
        businessName: "TheBurgerHotdog Main",
        apiKeyMask: "hp_live_••••••••••••84a2",
        webhookStatus: "Connected",
    },
    brevo: {
        enabled: true,
        senderName: "TheBurgerHotdog Receipts",
        senderEmail: "receipts@theburgerhotdog.com",
        apiKeyMask: "xkeysib-••••••••••••91f0",
        status: "Connected",
    },
    sms: {
        enabled: true,
        provider: "Semaphore PH",
        senderId: "BURGERHD",
        apiKeyMask: "sem_live_••••••••••••44c9",
        status: "Connected",
    },
};

export const INITIAL_ALERT_LOGS = [
    {
        id: "ALT-301",
        time: "7:18 PM",
        orderId: "ORD-1042",
        channel: "Email (Brevo)",
        recipient: "marco.reyes@email.com",
        status: "Sent",
    },
    {
        id: "ALT-300",
        time: "7:18 PM",
        orderId: "ORD-1042",
        channel: "Text (SMS)",
        recipient: "09171234567",
        status: "Sent",
    },
    {
        id: "ALT-299",
        time: "7:09 PM",
        orderId: "ORD-1041",
        channel: "Email (Brevo)",
        recipient: "andrea.cruz@email.com",
        status: "Sent",
    },
];
