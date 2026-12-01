function dateAfterDays(days) {
    const date = new Date();
    date.setDate(date.getDate() + days);
    return date.toISOString().slice(0, 10);
}

export const MENU_CATEGORIES = [
    "All",
    "Burgers",
    "Hotdogs",
    "Combos",
    "Sides",
    "Drinks and Add-Ons",
];

export const ADD_ON_OPTIONS = [
    { id: "NO-ONIONS", label: "No Onions", price: 0 },
    { id: "EXTRA-KETCHUP", label: "Extra Ketchup", price: 0 },
    { id: "EXTRA-CHEESE", label: "Extra Cheese Slice", price: 20 },
    { id: "SPICY-SAUCE", label: "Spicy House Sauce", price: 15 },
];

export const SAMPLE_BARCODES = [
    {
        code: "TBH-BAC-01",
        productName: "Crispy Bacon Strips",
        defaultExpiration: dateAfterDays(10),
        defaultQty: 20,
    },
    {
        code: "TBH-LET-01",
        productName: "Fresh Lettuce",
        defaultExpiration: dateAfterDays(5),
        defaultQty: 15,
    },
    {
        code: "TBH-PAT-01",
        productName: "Beef Burger Patty",
        defaultExpiration: dateAfterDays(8),
        defaultQty: 24,
    },
    {
        code: "TBH-BUN-01",
        productName: "Burger Buns",
        defaultExpiration: dateAfterDays(7),
        defaultQty: 30,
    },
    {
        code: "TBH-FRK-01",
        productName: "Jumbo Hotdog Frank",
        defaultExpiration: dateAfterDays(9),
        defaultQty: 20,
    },
];

export const DEFAULT_EMPLOYEE_PREFERENCES = {
    soundAlerts: true,
    defaultDiningMode: "Dine-In",
    autoReturnWelcome: false,
};
