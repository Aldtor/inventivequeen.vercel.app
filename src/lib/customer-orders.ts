import { supabase, type DbOrder, type DbOrderItem } from "./supabase";

export type CustomerOrder = Omit<
  DbOrder,
  "admin_notes" | "payment_id" | "updated_at" | "order_items"
> & {
  order_items: Omit<DbOrderItem, "order_id" | "color" | "flowers">[];
};

// Both account screens use the same projection. Keep internal notes, gateway
// references and future columns out of customer queries.
export async function customerOrders(owner: string): Promise<CustomerOrder[]> {
  const { data, error } = await supabase
    .from("orders")
    .select(
      "id,order_number,user_id,customer_name,phone,address,pincode,gift_note,status,payment_status,amount_total,created_at,order_items(id,product_id,product_name,price_text,unit_price,quantity,image_url,custom)",
    )
    .eq("user_id", owner)
    .order("created_at", { ascending: false });
  if (error) throw error;
  return data.filter((order) => order.user_id === owner);
}

export function canRemoveOrder(order: CustomerOrder) {
  return (
    (order.status === "cancelled" || order.status === "pending") &&
    (order.payment_status === "failed" ||
      (order.payment_status === "pending" && order.status === "cancelled"))
  );
}

export async function removeCustomerOrder(order: CustomerOrder, owner: string) {
  if (order.user_id !== owner || !canRemoveOrder(order)) return false;
  // A single parent delete cascades to the lines. Match the last seen state so
  // a newly paid order cannot be removed using a stale screen.
  const { data, error } = await supabase
    .from("orders")
    .delete()
    .eq("id", order.id)
    .eq("user_id", owner)
    .eq("status", order.status)
    .eq("payment_status", order.payment_status)
    .select("id")
    .single();
  return !error && data?.id === order.id;
}
