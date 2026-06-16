import { supabase } from "../lib/supabase.js";

export async function getFeed() {
  const { data, error } = await supabase
    .from("social_feed")
    .select("*")
    .order("published_at", { ascending: false })
    .limit(30);

  if (error) throw error;
  return data || [];
}

export async function getPostsByAuthor(authorId) {
  const { data, error } = await supabase
    .from("social_feed")
    .select("*")
    .eq("author_id", authorId)
    .order("published_at", { ascending: false });
  if (error) throw error;
  return data || [];
}


export async function getSavedPostsByUser(userId) {
  const { data: saved, error: savedError } = await supabase
    .from("saved_materials")
    .select("material_id")
    .eq("profile_id", userId)
    .order("saved_at", { ascending: false });

  if (savedError) throw savedError;
  const materialIds = (saved || []).map((item) => item.material_id).filter(Boolean);
  if (materialIds.length === 0) return [];

  const { data, error } = await supabase
    .from("social_feed")
    .select("*")
    .in("material_id", materialIds);

  if (error) throw error;
  const order = new Map(materialIds.map((id, index) => [id, index]));
  return (data || []).sort((a, b) => (order.get(a.material_id) ?? 9999) - (order.get(b.material_id) ?? 9999));
}

export async function getMaterialFeed() {
  const { data, error } = await supabase
    .from("social_feed")
    .select("*")
    .not("material_id", "is", null)
    .order("published_at", { ascending: false });
  if (error) throw error;
  return data || [];
}

export async function getMaterialDetail(materialId) {
  const { data, error } = await supabase
    .from("social_feed")
    .select("*")
    .eq("material_id", materialId)
    .maybeSingle();
  if (error) throw error;
  return data;
}

export async function createMaterialPost({ userId, description, title, subject, materialType = "pdf", fileUrl, externalUrl, communityId, mediaUrl, mediaType }) {
  const { data: post, error: postError } = await supabase
    .from("posts")
    .insert({
      author_id: userId,
      community_id: communityId || null,
      type: "material",
      body: description,
      visibility: communityId ? "community" : "public",
      media_url: mediaUrl || null,
      media_type: mediaType || null
    })
    .select()
    .single();

  if (postError) throw postError;

  const { data: material, error: materialError } = await supabase
    .from("materials")
    .insert({
      post_id: post.id,
      author_id: userId,
      community_id: communityId || null,
      title,
      description,
      type: materialType,
      subject,
      file_url: fileUrl || null,
      external_url: externalUrl || null,
      visibility: communityId ? "community" : "public"
    })
    .select()
    .single();

  if (materialError) throw materialError;
  return { post, material };
}

export async function togglePostLike({ userId, postId, authorId }) {
  const { data: existing } = await supabase.from("likes").select("id").eq("profile_id", userId).eq("post_id", postId).maybeSingle();
  if (existing) {
    const { error } = await supabase.from("likes").delete().eq("id", existing.id);
    if (error) throw error;
    return false;
  }

  const { error } = await supabase.from("likes").insert({ profile_id: userId, post_id: postId });
  if (error) throw error;
  if (authorId && authorId !== userId) {
    await createNotification({ profileId: authorId, actorId: userId, type: "like", title: "Nova curtida", body: "Alguém curtiu sua publicação.", linkUrl: "/home" });
  }
  return true;
}

export async function saveMaterial({ userId, materialId }) {
  const { data: existing, error: findError } = await supabase
    .from("saved_materials")
    .select("profile_id")
    .eq("profile_id", userId)
    .eq("material_id", materialId)
    .maybeSingle();

  if (findError) throw findError;

  if (existing) {
    const { error } = await supabase
      .from("saved_materials")
      .delete()
      .eq("profile_id", userId)
      .eq("material_id", materialId);
    if (error) throw error;
    return false;
  }

  const { error } = await supabase
    .from("saved_materials")
    .insert({ profile_id: userId, material_id: materialId });
  if (error) throw error;
  return true;
}

export async function addComment({ userId, postId, materialId, body, parentCommentId = null, authorId }) {
  const { error } = await supabase.from("comments").insert({
    author_id: userId,
    post_id: postId || null,
    material_id: materialId || null,
    parent_comment_id: parentCommentId,
    body
  });
  if (error) throw error;
  if (authorId && authorId !== userId) {
    await createNotification({ profileId: authorId, actorId: userId, type: parentCommentId ? "reply" : "comment", title: parentCommentId ? "Nova resposta" : "Novo comentário", body, linkUrl: "/home" });
  }
}

export async function sharePost({ userId, postId, materialId, message, targetUrl }) {
  const { error } = await supabase.from("shares").insert({
    profile_id: userId,
    post_id: postId || null,
    material_id: materialId || null,
    target_url: targetUrl || null,
    message
  });
  if (error) throw error;
}

export async function getComments(postId) {
  const { data, error } = await supabase
    .from("comments")
    .select("*, profiles:author_id(full_name, avatar_url, grade)")
    .eq("post_id", postId)
    .order("created_at", { ascending: true });
  if (error) throw error;
  return data || [];
}

export async function deletePost({ userId, postId }) {
  const { data: post, error: findError } = await supabase
    .from("posts")
    .select("id, author_id")
    .eq("id", postId)
    .maybeSingle();

  if (findError) throw findError;
  if (!post) throw new Error("Publicação não encontrada.");
  if (post.author_id !== userId) throw new Error("Você só pode excluir suas próprias publicações.");

  await supabase.from("shares").delete().eq("post_id", postId);
  await supabase.from("comments").delete().eq("post_id", postId);
  await supabase.from("likes").delete().eq("post_id", postId);
  await supabase.from("materials").delete().eq("post_id", postId);

  const { error } = await supabase.from("posts").delete().eq("id", postId).eq("author_id", userId);
  if (error) throw error;
  return true;
}

export async function createNotification({ profileId, actorId, type, title, body, linkUrl }) {
  const { error } = await supabase.from("notifications").insert({
    profile_id: profileId,
    actor_id: actorId || null,
    type,
    title,
    body,
    link_url: linkUrl || null
  });
  if (error) console.warn("Falha ao criar notificação", error.message);
}

export async function getShareCommunities(userId) {
  const { data, error } = await supabase
    .from("community_members")
    .select("community_id, communities:community_id(id, name, slug, category)")
    .eq("profile_id", userId)
    .eq("status", "active")
    .order("joined_at", { ascending: false });
  if (error) throw error;
  return (data || []).map((item) => item.communities).filter(Boolean);
}

export async function sharePostToCommunity({ userId, postId, materialId, message, communityId }) {
  await sharePost({ userId, postId, materialId, message, targetUrl: `community:${communityId}` });
  if (communityId) {
    const { error } = await supabase.from("community_chat_messages").insert({
      community_id: communityId,
      sender_id: userId,
      body: message || "Compartilhou uma publicação do feed.",
      material_id: materialId || null
    });
    if (error) throw error;
  }
}
