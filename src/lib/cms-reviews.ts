import { useEffect, useState } from "react";
import { supabase } from "./supabase";
import { useAuth } from "./auth";
import { sanitizeText } from "./security";

export interface ReviewItem {
  id: string;
  handle: string;
  location: string;
  text: string;
  rating: number;
  item: string;
  productId?: string;
  category: "doll" | "bouquet" | "plushie" | "keychain" | "misc";
  date: string;
  isApproved: boolean;
  isFeatured: boolean;
}

const fields =
  "id,author_handle,author_name,location,review_text,rating,item_name,product_id,category,created_at,is_approved,is_featured";

export function useReviews() {
  const { isAdmin, user } = useAuth();
  const [reviews, setReviews] = useState<ReviewItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [version, reload] = useState(0);
  const [saving, setSaving] = useState(false);
  const retry = () => reload((n) => n + 1);

  useEffect(() => {
    const controller = new AbortController();
    let active = true;
    const timer = setTimeout(() => controller.abort(), 8000);
    async function load() {
      setLoading(true);
      setError("");
      try {
        const query = supabase
          .from("reviews")
          .select(fields)
          .order("created_at", { ascending: false });
        if (!isAdmin) query.eq("is_approved", true);
        const result = await query.abortSignal(controller.signal);
        if (result.error) throw result.error;
        const mapped = result.data
          .map((row) => ({
            id: row.id,
            handle: row.author_handle || row.author_name || "Customer",
            location: row.location || "",
            text: row.review_text,
            rating: Number(row.rating),
            item: row.item_name,
            productId: row.product_id,
            category: row.category,
            date: new Date(row.created_at).toLocaleDateString("en-IN", {
              month: "short",
              year: "numeric",
            }),
            isApproved: row.is_approved === true,
            isFeatured: row.is_featured === true,
          }))
          .filter(
            (r) =>
              r.text &&
              Number.isInteger(r.rating) &&
              r.rating >= 1 &&
              r.rating <= 5 &&
              (isAdmin || r.isApproved),
          );
        if (active) setReviews(mapped);
      } catch {
        if (active) setError("We couldn’t load the latest reviews.");
      } finally {
        clearTimeout(timer);
        if (active) setLoading(false);
      }
    }
    void load();
    return () => {
      active = false;
      clearTimeout(timer);
      controller.abort();
    };
  }, [isAdmin, version]);

  async function save(action: () => PromiseLike<{ error: unknown }>) {
    if (saving) return false;
    setSaving(true);
    try {
      const result = await action();
      if (result.error) throw result.error;
      retry();
      return true;
    } catch {
      setError("This change couldn’t be saved. Please try again.");
      return false;
    } finally {
      setSaving(false);
    }
  }
  function addReview(review: Omit<ReviewItem, "id" | "date">) {
    const handle = sanitizeText(review.handle, 60);
    return save(() =>
      supabase.from("reviews").insert({
        author_handle: handle,
        author_name: handle.replace(/^@/, "") || "Customer",
        location: sanitizeText(review.location, 80),
        item_name: sanitizeText(review.item, 120),
        product_id: review.productId || null,
        user_id: user?.id ?? null,
        category: review.category,
        rating: review.rating,
        review_text: sanitizeText(review.text, 2000),
        is_approved: isAdmin && review.isApproved,
        is_featured: isAdmin && review.isFeatured,
      }),
    );
  }
  function updateReview(id: string, patch: Partial<Pick<ReviewItem, "isApproved" | "isFeatured">>) {
    return save(() =>
      supabase
        .from("reviews")
        .update({ is_approved: patch.isApproved, is_featured: patch.isFeatured })
        .eq("id", id)
        .select("id")
        .single(),
    );
  }
  function deleteReview(id: string) {
    return save(() => supabase.from("reviews").delete().eq("id", id).select("id").single());
  }
  return {
    reviews,
    approvedReviews: reviews.filter((r) => r.isApproved),
    addReview,
    updateReview,
    deleteReview,
    loading,
    saving,
    error,
    retry,
  };
}
