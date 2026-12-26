import type { Field } from "./UI";
import { methods, roles, datePK } from "./api";
export type Resource = {
  title: string;
  columns: string[];
  fields?: Field[];
  action?: string;
  canEdit?: string[];
  initial?: Record<string, unknown>;
};
const f = (
  name: string,
  label: string,
  type = "text",
  required = false,
  extra: Partial<Field> = {},
): Field => ({ name, label, type, required, ...extra });
const bilingual = [
  f("name", "Name", "text", true),
  f("name_ur", "Name in Urdu"),
  f("description", "Description", "textarea"),
  f("description_ur", "Description in Urdu", "textarea"),
];
export const resources: Record<string, Resource> = {
  bookings: {
    title: "Bookings",
    columns: [
      "number",
      "customer_name",
      "service_name",
      "destination",
      "departure_at",
      "status",
      "total",
      "paid",
      "balance",
      "preparation",
    ],
  },
  customers: {
    title: "Customers",
    columns: ["full_name", "phone", "email", "created_at"],
    action: "customer_save",
    canEdit: roles.operations,
    fields: [
      f("full_name", "Full name", "text", true),
      f("phone", "Phone"),
      f("email", "Email", "email"),
      f("address", "Address", "textarea"),
    ],
  },
  services: {
    title: "Services",
    columns: ["name", "category", "active"],
    action: "service_save",
    canEdit: roles.admin,
    initial: { active: true, category: "flight" },
    fields: [
      ...bilingual,
      f("category", "Category", "select", true, {
        options: [
          "flight",
          "hotel",
          "visa",
          "umrah",
          "tour",
          "car",
          "transfer",
        ],
      }),
      f("icon", "Icon", "select", false, {
        options: [
          "Plane",
          "Hotel",
          "FileCheck",
          "Landmark",
          "Globe",
          "Car",
          "MapPin",
        ],
      }),
      f("image", "Service image", "image"),
      f("active", "Active", "checkbox"),
    ],
  },
  packages: {
    title: "Tour Packages",
    columns: [
      "image",
      "name",
      "destination",
      "start_date",
      "price",
      "capacity",
      "published",
      "archived",
    ],
    action: "package_save",
    canEdit: roles.admin,
    initial: { capacity: 10, price: 0 },
    fields: [
      ...bilingual,
      f("service_id", "Service", "entity", true, { resource: "services" }),
      f("destination", "Destination", "text", true),
      f("start_date", "Start date", "date", true),
      f("end_date", "End date", "date", true),
      f("price", "Price per traveler", "money", true),
      f("capacity", "Total seats", "number", true, { min: 1, max: 10000 }),
      f("image", "Package image", "image"),
      f("gallery", "Package gallery URLs", "url_list", false, {
        hint: "One existing public image URL per line. Do not use customer documents.",
      }),
      f("included", "Included", "textarea"),
      f("excluded", "Excluded", "textarea"),
      f("itinerary", "Itinerary", "textarea"),
      f("published", "Published", "checkbox"),
      f("archived", "Archived", "checkbox"),
    ],
  },
  payments: {
    title: "Payments",
    columns: [
      "receipt_number",
      "amount",
      "method",
      "reference",
      "paid_at",
      "reversed_at",
    ],
  },
  refunds: {
    title: "Refunds",
    columns: ["number", "amount", "status", "reason", "paid_at"],
  },
  expenses: {
    title: "Expenses & Supplier Costs",
    columns: [
      "kind",
      "category",
      "description",
      "amount",
      "paid_at",
      "reversed_at",
    ],
    action: "expense_create",
    canEdit: roles.finance,
    initial: { kind: "agency_expense", method: "cash", paid_at: datePK() },
    fields: [
      f("kind", "Expense type", "select", true, {
        options: ["supplier_cost", "agency_expense"],
      }),
      f("booking_id", "Related booking", "entity", false, {
        resource: "bookings",
        hint: "Required for supplier costs.",
      }),
      f("category", "Category", "text", true),
      f("description", "Description", "textarea", true),
      f("amount", "Amount", "money", true),
      f("method", "Payment method", "select", true, { options: methods }),
      f("reference", "Transaction reference"),
      f("paid_at", "Payment date", "date", true),
    ],
  },
  documents: {
    title: "Documents",
    columns: ["original_name", "kind", "status", "expiry_date", "created_at"],
  },
  notifications: {
    title: "Notifications",
    columns: ["message", "urgency", "created_at", "read_at"],
  },
  reviews: {
    title: "Customer Reviews",
    columns: ["author", "rating", "content", "consent", "published"],
    action: "review_save",
    canEdit: roles.admin,
    fields: [f("published", "Publish with customer consent", "checkbox")],
  },
  gallery: {
    title: "Gallery",
    columns: ["image", "title", "published"],
    action: "gallery_save",
    canEdit: roles.admin,
    fields: [
      f("title", "Title", "text", true),
      f("title_ur", "Title in Urdu"),
      f("image", "Public image", "image", true),
      f("published", "Published", "checkbox"),
    ],
  },
  staff: {
    title: "Staff & Roles",
    columns: ["full_name", "email", "role", "active"],
    action: "staff_save",
    canEdit: ["super_admin"],
    initial: { role: "booking_staff", active: true },
    fields: [
      f("email", "Verified account email", "email", true),
      f("role", "Role", "select", true, {
        options: [
          "super_admin",
          "admin",
          "booking_staff",
          "accounts_staff",
          "visa_staff",
          "customer",
        ],
      }),
      f("active", "Active", "checkbox"),
    ],
  },
  audit: {
    title: "Audit Log",
    columns: ["action", "entity", "entity_id", "actor_id", "created_at"],
  },
};
export { f };
