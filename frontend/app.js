const API_BASE = "http://localhost:5000/api/v1";
const TOKEN_KEY = "nest-social-access-token";
const USER_KEY = "nest-social-user";

const statusBox = document.getElementById("statusBox");
const currentUserLabel = document.getElementById("currentUser");
const logoutBtn = document.getElementById("logoutBtn");

const signUpForm = document.getElementById("signUpForm");
const signInForm = document.getElementById("signInForm");
const createPostForm = document.getElementById("createPostForm");
const postsList = document.getElementById("postsList");
const postLimitInput = document.getElementById("postLimit");
const postCursorInput = document.getElementById("postCursor");
const refreshPostsBtn = document.getElementById("refreshPosts");
const loadMorePostsBtn = document.getElementById("loadMorePosts");
const createCommentForm = document.getElementById("createCommentForm");
const loadCommentsForm = document.getElementById("loadCommentsForm");
const commentsList = document.getElementById("commentsList");
const reactionForm = document.getElementById("reactionForm");
const removeReactionBtn = document.getElementById("removeReactionBtn");
const notificationLimitInput = document.getElementById("notificationLimit");
const notificationCursorInput = document.getElementById("notificationCursor");
const refreshNotificationsBtn = document.getElementById("refreshNotifications");
const loadMoreNotificationsBtn = document.getElementById(
  "loadMoreNotifications"
);
const markAllReadBtn = document.getElementById("markAllRead");
const notificationsList = document.getElementById("notificationsList");

const fetchPostForm = document.getElementById("fetchPostForm");
const updatePostForm = document.getElementById("updatePostForm");
const postUploadMediaForm = document.getElementById("postUploadMediaForm");
const postReplaceMediaForm = document.getElementById("postReplaceMediaForm");
const postDeleteMediaForm = document.getElementById("postDeleteMediaForm");
const deletePostForm = document.getElementById("deletePostForm");
const fetchPostReactionsForm = document.getElementById(
  "fetchPostReactionsForm"
);
const postDetailsOutput = document.getElementById("postDetailsOutput");
const postReactionsOutput = document.getElementById("postReactionsOutput");

const updateCommentForm = document.getElementById("updateCommentForm");
const deleteCommentForm = document.getElementById("deleteCommentForm");

const currentUserProfileForm = document.getElementById(
  "currentUserProfileForm"
);
const searchUsersForm = document.getElementById("searchUsersForm");
const getUserByIdForm = document.getElementById("getUserByIdForm");
const updateUserForm = document.getElementById("updateUserForm");
const uploadAvatarForm = document.getElementById("uploadAvatarForm");
const uploadCoverForm = document.getElementById("uploadCoverForm");
const userOutput = document.getElementById("userOutput");
const searchUsersOutput = document.getElementById("searchUsersOutput");

const sendFriendRequestForm = document.getElementById("sendFriendRequestForm");
const cancelFriendRequestForm = document.getElementById(
  "cancelFriendRequestForm"
);
const acceptFriendRequestForm = document.getElementById(
  "acceptFriendRequestForm"
);
const rejectFriendRequestForm = document.getElementById(
  "rejectFriendRequestForm"
);
const unfriendForm = document.getElementById("unfriendForm");
const reloadFriendsForm = document.getElementById("reloadFriendsForm");
const friendsOutput = document.getElementById("friendsOutput");
const friendRequestsOutput = document.getElementById("friendRequestsOutput");

const createPrivateConversationForm = document.getElementById(
  "createPrivateConversationForm"
);
const createGroupConversationForm = document.getElementById(
  "createGroupConversationForm"
);
const listConversationsForm = document.getElementById("listConversationsForm");
const getConversationForm = document.getElementById("getConversationForm");
const updateConversationForm = document.getElementById(
  "updateConversationForm"
);
const addParticipantsForm = document.getElementById("addParticipantsForm");
const removeParticipantsForm = document.getElementById(
  "removeParticipantsForm"
);
const deleteConversationForm = document.getElementById(
  "deleteConversationForm"
);
const conversationOutput = document.getElementById("conversationOutput");
const conversationListOutput = document.getElementById(
  "conversationListOutput"
);

const sendMessageForm = document.getElementById("sendMessageForm");
const listMessagesForm = document.getElementById("listMessagesForm");
const getMessageForm = document.getElementById("getMessageForm");
const updateMessageForm = document.getElementById("updateMessageForm");
const deleteMessageForm = document.getElementById("deleteMessageForm");
const markMessageSeenForm = document.getElementById("markMessageSeenForm");
const messageOutput = document.getElementById("messageOutput");
const messageListOutput = document.getElementById("messageListOutput");

const state = {
  token: null,
  user: null,
  nextPostCursor: null,
  nextNotificationCursor: null,
};

function getSelectedFiles(formData, fieldName = "mediaFiles") {
  return formData
    .getAll(fieldName)
    .filter((value) => value instanceof File && value.size > 0);
}

function normalizeCloudinaryResource(resource) {
  if (!resource || !resource.public_id) {
    throw new Error("Cloudinary upload failed: missing public_id.");
  }

  const version = Number(resource.version);
  if (Number.isNaN(version)) {
    throw new Error("Cloudinary upload failed: invalid version value.");
  }

  const fallbackName =
    resource.public_id.split("/").pop() ?? resource.public_id;
  return {
    public_id: resource.public_id,
    version,
    display_name:
      resource.display_name ?? resource.original_filename ?? fallbackName,
    format: resource.format ?? "jpg",
    resource_type: resource.resource_type ?? "image",
  };
}

async function uploadMediaFilesToCloudinary(files) {
  if (!files || files.length === 0) {
    return [];
  }

  if (!state.token) {
    throw new Error("Sign in to upload media.");
  }

  if (files.length === 1) {
    const formData = new FormData();
    formData.append("file", files[0]);
    const response = await apiRequest("/cloudinary/upload", {
      method: "POST",
      body: formData,
    });
    return response?.data ? [normalizeCloudinaryResource(response.data)] : [];
  }

  const multiFormData = new FormData();
  files.forEach((file) => multiFormData.append("files", file));
  const response = await apiRequest("/cloudinary/upload-multiple", {
    method: "POST",
    body: multiFormData,
  });
  const uploaded = Array.isArray(response?.data) ? response.data : [];
  return uploaded.map(normalizeCloudinaryResource);
}

async function resolveMediaPayload(formData, options = {}) {
  const fieldName = options.fieldName ?? "mediaFiles";
  const jsonField = options.jsonField ?? "mediaJson";
  const files = getSelectedFiles(formData, fieldName);

  if (files.length > 0) {
    setStatus("Uploading media to Cloudinary...", "info");
    return uploadMediaFilesToCloudinary(files);
  }

  const mediaJson = formData.get(jsonField);
  if (!mediaJson) {
    return [];
  }

  const parsed = parseJsonInput(mediaJson, []);
  if (!Array.isArray(parsed)) {
    throw new Error("Media JSON must be an array of entries.");
  }
  return parsed;
}

function setStatus(message, tone = "info") {
  statusBox.textContent = message;
  statusBox.dataset.tone = tone;
}

function escapeHtml(value) {
  return value
    .toString()
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#039;");
}

function formatDate(value) {
  if (!value) return "n/a";
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) {
    return escapeHtml(value);
  }
  return `${date.toLocaleDateString()} ${date.toLocaleTimeString()}`;
}

function normalizeReactionsCount(reactions) {
  if (!reactions) return {};
  if (reactions instanceof Map) {
    return Object.fromEntries(reactions.entries());
  }
  if (typeof reactions === "object") {
    return reactions;
  }
  return {};
}

function renderJsonOutput(element, value, emptyMessage) {
  if (!element) return;
  if (
    value === undefined ||
    value === null ||
    (Array.isArray(value) && value.length === 0) ||
    (typeof value === "object" &&
      !Array.isArray(value) &&
      Object.keys(value).length === 0)
  ) {
    element.textContent = emptyMessage;
    element.classList.add("empty");
    return;
  }

  element.textContent = JSON.stringify(value, null, 2);
  element.classList.remove("empty");
}

function parseJsonInput(value, fallback = null) {
  const trimmed = typeof value === "string" ? value.trim() : "";
  if (!trimmed) return fallback;
  try {
    return JSON.parse(trimmed);
  } catch (error) {
    throw new Error("Invalid JSON input. Please provide valid JSON.");
  }
}

function parseIdList(value) {
  if (!value) return [];
  return value
    .split(",")
    .map((part) => part.trim())
    .filter(Boolean);
}

function handleFormSubmit(form, handler) {
  if (!form) return;
  form.addEventListener("submit", async (event) => {
    event.preventDefault();
    const submitButton = form.querySelector('button[type="submit"]');
    if (submitButton) submitButton.disabled = true;
    try {
      await handler(new FormData(form));
    } catch (error) {
      const message =
        error instanceof Error ? error.message : "Unexpected error occurred.";
      setStatus(message, "error");
    } finally {
      if (submitButton) submitButton.disabled = false;
    }
  });
}

function persistSession() {
  if (state.token) {
    localStorage.setItem(TOKEN_KEY, state.token);
    localStorage.setItem(USER_KEY, JSON.stringify(state.user));
  } else {
    localStorage.removeItem(TOKEN_KEY);
    localStorage.removeItem(USER_KEY);
  }
}

function updateAuthUI() {
  const signedIn = Boolean(state.token);
  currentUserLabel.textContent = signedIn
    ? `Signed in as ${state.user?.name ?? state.user?.email ?? "Unknown user"}`
    : "Not signed in.";
  logoutBtn.disabled = !signedIn;

  document.querySelectorAll("[data-requires-auth]").forEach((section) => {
    section.classList.toggle("disabled", !signedIn);
    section
      .querySelectorAll("input, textarea, select, button")
      .forEach((el) => {
        el.disabled = !signedIn;
      });
  });
}

function restoreSession() {
  const storedToken = localStorage.getItem(TOKEN_KEY);
  const storedUser = localStorage.getItem(USER_KEY);
  if (storedToken) {
    state.token = storedToken;
  }
  if (storedUser) {
    try {
      state.user = JSON.parse(storedUser);
    } catch (error) {
      state.user = null;
    }
  }
  updateAuthUI();
}

async function apiRequest(path, options = {}) {
  const { method = "GET", body = undefined, auth = true } = options;
  const headers = options.headers ? { ...options.headers } : {};
  let payload = body;

  if (payload && !(payload instanceof FormData)) {
    headers["Content-Type"] = "application/json";
    payload = JSON.stringify(payload);
  }

  if (auth && state.token) {
    headers.Authorization = `Bearer ${state.token}`;
  }

  const response = await fetch(`${API_BASE}${path}`, {
    method,
    headers,
    body: payload,
  });

  let data = null;
  const contentType = response.headers.get("content-type") ?? "";
  if (contentType.includes("application/json")) {
    data = await response.json();
  } else {
    data = await response.text();
  }

  if (!response.ok) {
    const message = data?.message ?? response.statusText;
    throw new Error(Array.isArray(message) ? message.join(", ") : message);
  }

  return data;
}

function setTargetPost(postId) {
  document.querySelectorAll("[data-post-target]").forEach((input) => {
    input.value = postId;
  });
  setStatus(`Filled post target inputs with ${postId}.`, "success");
}

function renderPosts(posts, append = false) {
  if (!append) {
    postsList.innerHTML = "";
  }

  if (!posts.length) {
    postsList.innerHTML = "<p>No posts yet.</p>";
    return;
  }

  posts.forEach((post) => {
    const article = document.createElement("article");
    const mediaMarkup =
      Array.isArray(post.mediaFiles) && post.mediaFiles.length
        ? `<div class="media-section">
              <div class="media-grid">
                ${post.mediaFiles
                  .map((media) => {
                    const url = escapeHtml(media.url ?? "");
                    const caption = escapeHtml(
                      media.display_name ?? media.public_id ?? "media"
                    );
                    if (media.resource_type === "video") {
                      return `<figure><video src="${url}" controls></video><figcaption>${caption}</figcaption></figure>`;
                    }
                    return `<figure><img src="${url}" alt="${caption}" /><figcaption>${caption}</figcaption></figure>`;
                  })
                  .join("")}
              </div>
            </div>`
        : "";

    const reactionCounts = escapeHtml(
      JSON.stringify(normalizeReactionsCount(post.reactionsCount), null, 2)
    );

    article.innerHTML = `
      <h3>${escapeHtml(post.authorName ?? "Unknown author")}</h3>
      <p class="meta">Post ID: <code>${escapeHtml(
        post._id
      )}</code> • Author ID: <code>${escapeHtml(
      post.authorId ?? "n/a"
    )}</code></p>
      <p class="meta">Created: ${formatDate(
        post.createdAt
      )} • Privacy: ${escapeHtml(
      post.privacy ?? "public"
    )} • My reaction: ${escapeHtml(post.myReaction ?? "none")}</p>
      <p>${escapeHtml(post.content ?? "")}</p>
      <p><strong>Reaction counts:</strong></p>
      <pre>${reactionCounts}</pre>
      ${mediaMarkup}
      <div class="actions">
        <button type="button" class="secondary" data-action="use-post" data-post-id="${escapeHtml(
          post._id
        )}">Use this post ID</button>
      </div>
    `;

    postsList.appendChild(article);
  });
}

function renderComments(comments) {
  commentsList.innerHTML = "";
  if (!comments.length) {
    commentsList.innerHTML = "<p>No comments found.</p>";
    return;
  }

  comments.forEach((comment) => {
    const item = document.createElement("article");
    const replies = Array.isArray(comment.replies) ? comment.replies : [];
    const repliesMarkup = replies.length
      ? `<details><summary>${replies.length} repl${
          replies.length === 1 ? "y" : "ies"
        }</summary><pre>${escapeHtml(
          JSON.stringify(replies, null, 2)
        )}</pre></details>`
      : "";
    item.innerHTML = `
      <h3>${escapeHtml(comment.userCommentName ?? "Unknown user")}</h3>
      <p class="meta">Comment ID: <code>${escapeHtml(comment._id)}</code></p>
      <p class="meta">Post: <code>${escapeHtml(comment.postId ?? "")}</code></p>
      <p>${escapeHtml(comment.content ?? "")}</p>
      <p class="meta">Replying to: ${escapeHtml(
        comment.replyToUserName ?? "nobody"
      )}</p>
      <p class="meta">Created: ${formatDate(comment.createdAt)}</p>
      ${repliesMarkup}
    `;
    commentsList.appendChild(item);
  });
}

function renderNotifications(notifications) {
  notificationsList.innerHTML = "";
  if (!notifications.length) {
    notificationsList.innerHTML = "<p>No notifications yet.</p>";
    return;
  }

  notifications.forEach((notification) => {
    const article = document.createElement("article");
    article.innerHTML = `
      <h3>${escapeHtml(notification.type ?? "notification")}</h3>
      <p>${escapeHtml(notification.content ?? "")}</p>
      <p class="meta">${formatDate(notification.createdAt)} • Status: ${
      notification.isRead ? "Read" : "Unread"
    }</p>
      <p class="meta">Sender: ${escapeHtml(
        notification.senderName ?? "Unknown"
      )}</p>
      <div class="actions">
        <button type="button" class="secondary" data-action="mark-read" data-notification-id="${escapeHtml(
          notification._id
        )}" ${notification.isRead ? "disabled" : ""}>Mark as read</button>
      </div>
    `;
    notificationsList.appendChild(article);
  });
}

async function handleSignUp(event) {
  event.preventDefault();
  const formData = new FormData(signUpForm);
  const payload = Object.fromEntries(formData.entries());

  try {
    const response = await apiRequest("/auth/sign-up", {
      method: "POST",
      body: payload,
      auth: false,
    });
    const createdUser = response?.data;
    setStatus(
      `Account created for ${
        createdUser?.name ?? payload.name
      }. You can sign in now.`,
      "success"
    );
    signUpForm.reset();
  } catch (error) {
    setStatus(`Sign-up failed: ${error.message}`, "error");
  }
}

async function handleSignIn(event) {
  event.preventDefault();
  const formData = new FormData(signInForm);
  const payload = Object.fromEntries(formData.entries());

  try {
    const response = await apiRequest("/auth/sign-in", {
      method: "POST",
      body: payload,
      auth: false,
    });

    state.token = response.accessToken;
    state.user = response.data;
    persistSession();
    updateAuthUI();
    setStatus(
      `Signed in as ${
        response.data?.name ?? response.data?.email ?? "Unknown user"
      }.`,
      "success"
    );
    await loadPosts({ resetInputCursor: true });
    await loadNotifications({ resetInputCursor: true });
  } catch (error) {
    setStatus(`Sign-in failed: ${error.message}`, "error");
  }
}

function handleLogout() {
  state.token = null;
  state.user = null;
  state.nextPostCursor = null;
  state.nextNotificationCursor = null;
  persistSession();
  updateAuthUI();
  postsList.innerHTML = "";
  commentsList.innerHTML = "";
  notificationsList.innerHTML = "";
  setStatus("Signed out.", "info");
}

async function handleCreatePost(event) {
  event.preventDefault();
  const formData = new FormData(createPostForm);
  const mediaPayload = await resolveMediaPayload(formData);

  const payload = Object.fromEntries(formData.entries());
  if (!payload.backgroundColor) delete payload.backgroundColor;
  delete payload.mediaFiles;

  try {
    const response = await apiRequest("/posts", {
      method: "POST",
      body: payload,
    });
    const createdPost = response?.data;
    const postId = createdPost?._id;

    if (postId && mediaPayload.length > 0) {
      await apiRequest(`/posts/${postId}/upload`, {
        method: "PATCH",
        body: mediaPayload,
      });
    }

    setStatus(`Post created (${postId ?? "unknown id"}).`, "success");
    createPostForm.reset();
    await loadPosts({ resetInputCursor: true });
  } catch (error) {
    setStatus(`Create post failed: ${error.message}`, "error");
  }
}

async function loadPosts(options = {}) {
  if (!state.token) {
    setStatus("Sign in to view posts.", "error");
    return;
  }

  const {
    cursor = undefined,
    append = false,
    resetInputCursor = false,
  } = options;
  const limitValue = Number(postLimitInput.value) || 10;
  const params = new URLSearchParams();
  params.set("limit", String(limitValue));

  if (cursor) {
    params.set("cursor", cursor);
  } else {
    const manualCursor = postCursorInput.value.trim();
    if (manualCursor) {
      params.set("cursor", manualCursor);
    }
  }

  try {
    const response = await apiRequest(`/posts?${params.toString()}`);
    const posts = Array.isArray(response?.data) ? response.data : [];
    state.nextPostCursor = response?.hasNextPage
      ? response?.cursor ?? null
      : null;
    renderPosts(posts, append);
    if (resetInputCursor) {
      postCursorInput.value = "";
    }
    setStatus(
      `Loaded ${posts.length} posts${
        response?.hasNextPage ? " (more available)" : ""
      }.`,
      "success"
    );
  } catch (error) {
    setStatus(`Failed to load posts: ${error.message}`, "error");
  }
}

async function handleCreateComment(event) {
  event.preventDefault();
  const formData = new FormData(createCommentForm);
  const payload = Object.fromEntries(formData.entries());

  if (!payload.parentCommentId) delete payload.parentCommentId;
  if (!payload.replyToUserId) delete payload.replyToUserId;

  try {
    const response = await apiRequest("/comments", {
      method: "POST",
      body: payload,
    });
    const createdComment = response?.data;
    setStatus(
      createdComment?._id
        ? `Comment added (${createdComment._id}).`
        : "Comment added.",
      "success"
    );
    createCommentForm.reset();
    document.querySelectorAll("[data-post-target]").forEach((input) => {
      if (input.name === "postId") {
        input.value = payload.postId;
      }
    });
    await loadComments({ postId: payload.postId });
  } catch (error) {
    setStatus(`Create comment failed: ${error.message}`, "error");
  }
}

async function loadComments({ postId } = {}) {
  const targetPostId = postId ?? new FormData(loadCommentsForm).get("postId");
  if (!targetPostId) {
    setStatus("Enter a post ID to load comments.", "error");
    return;
  }

  try {
    const response = await apiRequest(`/comments/post/${targetPostId}`);
    const comments = Array.isArray(response?.data) ? response.data : [];
    renderComments(comments);
    setStatus(`Loaded ${comments.length} comments.`, "success");
  } catch (error) {
    setStatus(`Failed to load comments: ${error.message}`, "error");
  }
}

async function handleLoadComments(event) {
  event.preventDefault();
  await loadComments();
}

async function handleReaction(event) {
  event.preventDefault();
  const formData = new FormData(reactionForm);
  const payload = Object.fromEntries(formData.entries());

  try {
    await apiRequest("/posts/reaction", {
      method: "POST",
      body: payload,
    });
    setStatus("Reaction saved.", "success");
    await loadPosts({ resetInputCursor: false });
  } catch (error) {
    setStatus(`Reaction failed: ${error.message}`, "error");
  }
}

async function handleRemoveReaction() {
  const formData = new FormData(reactionForm);
  const postId = formData.get("postId");
  if (!postId) {
    setStatus("Provide a post ID to remove your reaction.", "error");
    return;
  }

  try {
    await apiRequest("/posts/delete-reaction", {
      method: "POST",
      body: { postId },
    });
    setStatus("Reaction removed.", "success");
    await loadPosts({ resetInputCursor: false });
  } catch (error) {
    setStatus(`Remove reaction failed: ${error.message}`, "error");
  }
}

async function fetchPostDetails(postId, { silent = false } = {}) {
  if (!postId) return null;
  try {
    const response = await apiRequest(`/posts/${postId}`);
    renderJsonOutput(
      postDetailsOutput,
      response?.data ?? null,
      "Post not found or inaccessible."
    );
    if (!silent) {
      setStatus("Loaded post details.", "success");
    }
    return response;
  } catch (error) {
    renderJsonOutput(
      postDetailsOutput,
      null,
      "Post not found or inaccessible."
    );
    if (silent) {
      console.error(error);
      return null;
    }
    throw error;
  }
}

async function loadPostReactions(postId, { silent = false } = {}) {
  if (!postId) return null;
  try {
    const response = await apiRequest(`/posts/${postId}/reaction`);
    renderJsonOutput(
      postReactionsOutput,
      response?.data ?? [],
      "No reactions found."
    );
    if (!silent) {
      const count = Array.isArray(response?.data) ? response.data.length : 0;
      setStatus(`Loaded ${count} reactions.`, "success");
    }
    return response;
  } catch (error) {
    renderJsonOutput(postReactionsOutput, null, "Failed to load reactions.");
    if (silent) {
      console.error(error);
      return null;
    }
    throw error;
  }
}

async function onFetchPost(formData) {
  const postId = formData.get("postId")?.trim();
  if (!postId) throw new Error("Provide a post ID.");
  await fetchPostDetails(postId);
}

async function onUpdatePost(formData) {
  const postId = formData.get("postId")?.trim();
  if (!postId) throw new Error("Provide a post ID.");

  const body = {};
  const content = formData.get("content")?.trim();
  const privacy = formData.get("privacy");
  const backgroundColor = formData.get("backgroundColor")?.trim();

  if (content) body.content = content;
  if (privacy) body.privacy = privacy;
  if (backgroundColor) body.backgroundColor = backgroundColor;

  if (Object.keys(body).length === 0) {
    throw new Error("Provide at least one field to update.");
  }

  const response = await apiRequest(`/posts/${postId}`, {
    method: "PATCH",
    body,
  });

  setStatus("Post updated.", "success");
  await fetchPostDetails(postId, { silent: true });
  renderJsonOutput(
    postDetailsOutput,
    response?.data ?? null,
    "Post updated, but no data returned."
  );
  await loadPosts({ resetInputCursor: false });
}

async function onAppendPostMedia(formData) {
  const postId = formData.get("postId")?.trim();
  if (!postId) throw new Error("Provide a post ID.");
  const media = await resolveMediaPayload(formData);
  if (!Array.isArray(media) || media.length === 0) {
    throw new Error("Provide at least one media entry or file.");
  }

  await apiRequest(`/posts/${postId}/upload`, { method: "PATCH", body: media });
  setStatus("Media appended to post.", "success");
  await fetchPostDetails(postId, { silent: true });
}

async function onReplacePostMedia(formData) {
  const postId = formData.get("postId")?.trim();
  if (!postId) throw new Error("Provide a post ID.");
  const media = await resolveMediaPayload(formData);
  if (!Array.isArray(media) || media.length === 0) {
    throw new Error("Provide at least one media entry or file.");
  }

  await apiRequest(`/posts/${postId}/replace`, {
    method: "PATCH",
    body: media,
  });
  setStatus("Post media replaced.", "success");
  await fetchPostDetails(postId, { silent: true });
}

async function onRemovePostMedia(formData) {
  const postId = formData.get("postId")?.trim();
  const mediaId = formData.get("mediaId")?.trim();
  if (!postId || !mediaId) {
    throw new Error("Provide the post ID and media public_id.");
  }

  await apiRequest(`/posts/${postId}/upload`, {
    method: "DELETE",
    body: { mediaId },
  });
  setStatus("Media removed from post.", "success");
  await fetchPostDetails(postId, { silent: true });
}

async function onDeletePost(formData) {
  const postId = formData.get("postId")?.trim();
  if (!postId) throw new Error("Provide a post ID.");

  await apiRequest(`/posts/${postId}`, {
    method: "DELETE",
  });

  setStatus("Post deleted.", "success");
  renderJsonOutput(postDetailsOutput, null, "Post deleted or unavailable.");
  await loadPosts({ resetInputCursor: true });
}

async function onFetchPostReactions(formData) {
  const postId = formData.get("postId")?.trim();
  if (!postId) throw new Error("Provide a post ID.");
  await loadPostReactions(postId);
}

async function onUpdateComment(formData) {
  const commentId = formData.get("commentId")?.trim();
  const content = formData.get("content")?.trim();
  if (!commentId) throw new Error("Provide a comment ID.");
  if (!content) throw new Error("Provide comment content.");

  const response = await apiRequest(`/comments/${commentId}`, {
    method: "PATCH",
    body: { content },
  });

  setStatus("Comment updated.", "success");
  const updatedComment = response?.data;
  if (updatedComment?.postId) {
    await loadComments({ postId: updatedComment.postId });
  }
}

async function onDeleteComment(formData) {
  const commentId = formData.get("commentId")?.trim();
  if (!commentId) throw new Error("Provide a comment ID.");

  await apiRequest(`/comments/${commentId}`, {
    method: "DELETE",
  });
  setStatus("Comment deleted.", "success");
}

async function onLoadCurrentUser() {
  const response = await apiRequest("/users/profile");
  const current = response?.data ?? null;
  renderJsonOutput(userOutput, current, "Unable to load profile.");
  if (current) {
    state.user = current;
    persistSession();
    updateAuthUI();
  }
  setStatus("Loaded current user profile.", "success");
}

async function onSearchUsers(formData) {
  const q = formData.get("q")?.trim();
  const limit = Number(formData.get("limit")) || 10;
  const cursor = formData.get("cursor")?.trim();

  const params = new URLSearchParams();
  params.set("limit", String(limit));
  if (q) params.set("q", q);
  if (cursor) params.set("cursor", cursor);

  const response = await apiRequest(`/users?${params.toString()}`);
  const users = Array.isArray(response?.data) ? response.data : [];
  renderJsonOutput(
    searchUsersOutput,
    {
      items: users,
      hasNextPage: response?.hasNextPage ?? false,
      cursor: response?.cursor ?? null,
    },
    "No users found."
  );
  setStatus(`Loaded ${users.length} users.`, "success");
}

async function onGetUserById(formData) {
  const userId = formData.get("userId")?.trim();
  if (!userId) throw new Error("Provide a user ID.");
  const response = await apiRequest(`/users/${userId}`);
  renderJsonOutput(userOutput, response?.data ?? null, "User not found.");
  setStatus("Loaded user details.", "success");
}

async function onUpdateUser(formData) {
  const userId = formData.get("userId")?.trim();
  if (!userId) throw new Error("Provide a user ID.");
  const body = {};
  const name = formData.get("name")?.trim();
  const bio = formData.get("bio")?.trim();
  const birthdate = formData.get("birthdate")?.trim();
  const phoneNumber = formData.get("phoneNumber")?.trim();

  if (name) body.name = name;
  if (bio) body.bio = bio;
  if (birthdate) body.birthdate = birthdate;
  if (phoneNumber) body.phoneNumber = phoneNumber;

  if (Object.keys(body).length === 0) {
    throw new Error("Provide at least one field to update.");
  }

  const response = await apiRequest(`/users/${userId}`, {
    method: "PATCH",
    body,
  });

  const updatedUser = response?.data ?? null;
  renderJsonOutput(userOutput, updatedUser, "User updated.");
  if (updatedUser && state.user && state.user._id === updatedUser._id) {
    state.user = updatedUser;
    persistSession();
    updateAuthUI();
  }
  setStatus("User updated.", "success");
}

async function onUploadAvatar(formData) {
  const media = parseJsonInput(formData.get("mediaJson"));
  if (!media) throw new Error("Provide media JSON for the avatar.");

  const response = await apiRequest("/users/upload-avatar", {
    method: "POST",
    body: media,
  });
  const updatedUser = response?.data ?? null;
  renderJsonOutput(userOutput, updatedUser, "Avatar updated.");
  if (updatedUser && state.user && state.user._id === updatedUser._id) {
    state.user = updatedUser;
    persistSession();
    updateAuthUI();
  }
  setStatus("Avatar uploaded.", "success");
}

async function onUploadCover(formData) {
  const media = parseJsonInput(formData.get("mediaJson"));
  if (!media) throw new Error("Provide media JSON for the cover photo.");

  const response = await apiRequest("/users/upload-cover", {
    method: "POST",
    body: media,
  });
  const updatedUser = response?.data ?? null;
  renderJsonOutput(userOutput, updatedUser, "Cover updated.");
  if (updatedUser && state.user && state.user._id === updatedUser._id) {
    state.user = updatedUser;
    persistSession();
    updateAuthUI();
  }
  setStatus("Cover photo uploaded.", "success");
}

async function refreshFriendLists(options = {}) {
  const { silent = false } = options;
  let allGood = true;

  try {
    const friendsResponse = await apiRequest("/friends");
    renderJsonOutput(
      friendsOutput,
      friendsResponse?.data ?? [],
      "No friends yet."
    );
  } catch (error) {
    allGood = false;
    renderJsonOutput(friendsOutput, null, "Unable to load friends.");
    if (!silent) setStatus(`Failed to load friends: ${error.message}`, "error");
    console.error(error);
  }

  try {
    const pendingResponse = await apiRequest("/friends/request-pending");
    renderJsonOutput(
      friendRequestsOutput,
      pendingResponse?.data ?? [],
      "No pending requests."
    );
  } catch (error) {
    allGood = false;
    renderJsonOutput(
      friendRequestsOutput,
      null,
      "Unable to load pending requests."
    );
    if (!silent)
      setStatus(`Failed to load pending requests: ${error.message}`, "error");
    console.error(error);
  }

  if (allGood && !silent) {
    setStatus("Friend data refreshed.", "success");
  }

  return allGood;
}

async function onSendFriendRequest(formData) {
  const receiverId = formData.get("receiverId")?.trim();
  if (!receiverId) throw new Error("Provide a receiver user ID.");

  await apiRequest(`/friends/request/${receiverId}`, {
    method: "POST",
  });
  setStatus("Friend request sent.", "success");
  await refreshFriendLists({ silent: true });
}

async function onCancelFriendRequest(formData) {
  const receiverId = formData.get("receiverId")?.trim();
  if (!receiverId) throw new Error("Provide a receiver user ID.");

  await apiRequest(`/friends/cancel-request/${receiverId}`, {
    method: "POST",
  });
  setStatus("Friend request canceled.", "success");
  await refreshFriendLists({ silent: true });
}

async function onAcceptFriendRequest(formData) {
  const requestId = formData.get("requestId")?.trim();
  if (!requestId) throw new Error("Provide a friend request ID.");

  await apiRequest(`/friends/accept-request/${requestId}`, {
    method: "POST",
  });
  setStatus("Friend request accepted.", "success");
  await refreshFriendLists({ silent: true });
}

async function onRejectFriendRequest(formData) {
  const requestId = formData.get("requestId")?.trim();
  if (!requestId) throw new Error("Provide a friend request ID.");

  await apiRequest(`/friends/reject-request/${requestId}`, {
    method: "POST",
  });
  setStatus("Friend request rejected.", "success");
  await refreshFriendLists({ silent: true });
}

async function onUnfriend(formData) {
  const friendId = formData.get("friendId")?.trim();
  if (!friendId) throw new Error("Provide a friend user ID.");

  await apiRequest(`/friends/${friendId}`, {
    method: "DELETE",
  });
  setStatus("Removed from friends.", "success");
  await refreshFriendLists({ silent: true });
}

async function loadConversationsWithParams(
  limit,
  cursor,
  { silent = false } = {}
) {
  const params = new URLSearchParams();
  params.set("limit", String(limit ?? 10));
  if (cursor) params.set("cursor", cursor);

  try {
    const response = await apiRequest(`/conversations?${params.toString()}`);
    const conversations = Array.isArray(response?.data) ? response.data : [];
    renderJsonOutput(
      conversationListOutput,
      {
        items: conversations,
        hasNextPage: response?.hasNextPage ?? false,
        cursor: response?.cursor ?? null,
      },
      "No conversations found."
    );
    if (!silent) {
      setStatus(
        `Loaded ${conversations.length} conversations${
          response?.hasNextPage ? " (more available)" : ""
        }.`,
        "success"
      );
    }
    return response;
  } catch (error) {
    renderJsonOutput(
      conversationListOutput,
      null,
      "Unable to load conversations."
    );
    if (silent) {
      console.error(error);
      return null;
    }
    throw error;
  }
}

async function onCreatePrivateConversation(formData) {
  const participantId = formData.get("participantId")?.trim();
  if (!participantId) throw new Error("Provide a participant user ID.");

  const response = await apiRequest("/conversations/private", {
    method: "POST",
    body: { participantId },
  });
  renderJsonOutput(
    conversationOutput,
    response?.data ?? null,
    "Private conversation created."
  );
  setStatus("Private conversation created.", "success");
  await loadConversationsWithParams(10, "", { silent: true });
}

async function onCreateGroupConversation(formData) {
  const groupName = formData.get("groupName")?.trim();
  const participantIds = parseIdList(formData.get("participantIds"));
  const groupAvatar = parseJsonInput(formData.get("groupAvatarJson"));
  if (!groupName) throw new Error("Provide a group name.");

  const body = {
    groupName,
    participantIds,
  };
  if (groupAvatar) {
    body.groupAvatar = groupAvatar;
  }

  const response = await apiRequest("/conversations/group", {
    method: "POST",
    body,
  });
  renderJsonOutput(
    conversationOutput,
    response?.data ?? null,
    "Group conversation created."
  );
  setStatus("Group conversation created.", "success");
  await loadConversationsWithParams(10, "", { silent: true });
}

async function onListConversations(formData) {
  const limit = Number(formData.get("limit")) || 10;
  const cursor = formData.get("cursor")?.trim();
  await loadConversationsWithParams(limit, cursor, { silent: false });
}

async function onGetConversation(formData) {
  const conversationId = formData.get("conversationId")?.trim();
  if (!conversationId) throw new Error("Provide a conversation ID.");

  const response = await apiRequest(`/conversations/${conversationId}`);
  renderJsonOutput(
    conversationOutput,
    response?.data ?? null,
    "Conversation not found."
  );
  setStatus("Loaded conversation details.", "success");
}

async function onUpdateConversation(formData) {
  const conversationId = formData.get("conversationId")?.trim();
  if (!conversationId) throw new Error("Provide a conversation ID.");
  const groupName = formData.get("groupName")?.trim();
  const groupAvatar = parseJsonInput(formData.get("groupAvatarJson"));

  const body = {};
  if (groupName) body.groupName = groupName;
  if (groupAvatar) body.groupAvatar = groupAvatar;

  if (Object.keys(body).length === 0) {
    throw new Error("Provide at least one field to update.");
  }

  const response = await apiRequest(`/conversations/${conversationId}`, {
    method: "PATCH",
    body,
  });
  renderJsonOutput(
    conversationOutput,
    response?.data ?? null,
    "Conversation updated."
  );
  setStatus("Conversation updated.", "success");
}

async function onManageParticipants(formData, action) {
  const conversationId = formData.get("conversationId")?.trim();
  if (!conversationId) throw new Error("Provide a conversation ID.");
  const participantIds = parseIdList(formData.get("participantIds"));
  if (participantIds.length === 0) {
    throw new Error("Provide at least one participant ID.");
  }

  const path =
    action === "add"
      ? `/conversations/${conversationId}/add-members`
      : `/conversations/${conversationId}/remove-members`;

  await apiRequest(path, {
    method: "PATCH",
    body: { participantIds },
  });

  setStatus(
    action === "add" ? "Members added." : "Members removed.",
    "success"
  );
  await loadConversationsWithParams(10, "", { silent: true });
}

async function onAddParticipants(formData) {
  await onManageParticipants(formData, "add");
}

async function onRemoveParticipants(formData) {
  await onManageParticipants(formData, "remove");
}

async function onDeleteConversation(formData) {
  const conversationId = formData.get("conversationId")?.trim();
  if (!conversationId) throw new Error("Provide a conversation ID.");

  await apiRequest(`/conversations/${conversationId}`, {
    method: "DELETE",
  });
  setStatus("Conversation deleted.", "success");
  renderJsonOutput(
    conversationOutput,
    null,
    "Conversation deleted or unavailable."
  );
  await loadConversationsWithParams(10, "", { silent: true });
}

async function refreshMessagesForConversation(conversationId) {
  if (!conversationId) return null;
  try {
    const response = await apiRequest(
      `/messages/conversation/${conversationId}?limit=10`
    );
    const messages = Array.isArray(response?.data) ? response.data : [];
    renderJsonOutput(
      messageListOutput,
      {
        items: messages,
        hasNextPage: response?.hasNextPage ?? false,
        cursor: response?.cursor ?? null,
      },
      "No messages found."
    );
    return response;
  } catch (error) {
    console.error(error);
    return null;
  }
}

async function onSendMessage(formData) {
  const conversationId = formData.get("conversationId")?.trim();
  if (!conversationId) throw new Error("Provide a conversation ID.");
  const text = formData.get("text")?.trim();
  const mediaJson = formData.get("mediaJson");
  const mediaFiles = parseJsonInput(mediaJson, []);

  if (!text && (!Array.isArray(mediaFiles) || mediaFiles.length === 0)) {
    throw new Error("Provide text or at least one media file.");
  }

  const body = {};
  if (text) body.text = text;
  if (Array.isArray(mediaFiles) && mediaFiles.length > 0) {
    body.mediaFiles = mediaFiles;
  }

  const response = await apiRequest(
    `/messages/conversation/${conversationId}`,
    {
      method: "POST",
      body,
    }
  );
  renderJsonOutput(messageOutput, response?.data ?? null, "Message sent.");
  setStatus("Message sent.", "success");
  await refreshMessagesForConversation(conversationId);
}

async function onListMessages(formData) {
  const conversationId = formData.get("conversationId")?.trim();
  if (!conversationId) throw new Error("Provide a conversation ID.");
  const limit = Number(formData.get("limit")) || 10;
  const cursor = formData.get("cursor")?.trim();
  const mode = formData.get("mode");

  const basePath =
    mode === "latest-v2"
      ? `/messages/v2/conversation/${conversationId}`
      : `/messages/conversation/${conversationId}`;

  const params = new URLSearchParams();
  params.set("limit", String(limit));
  if (cursor) params.set("cursor", cursor);

  const response = await apiRequest(`${basePath}?${params.toString()}`);
  const messages = Array.isArray(response?.data) ? response.data : [];
  renderJsonOutput(
    messageListOutput,
    {
      items: messages,
      hasNextPage: response?.hasNextPage ?? false,
      cursor: response?.cursor ?? null,
    },
    "No messages found."
  );
  setStatus(`Loaded ${messages.length} messages.`, "success");
}

async function onGetMessage(formData) {
  const messageId = formData.get("messageId")?.trim();
  if (!messageId) throw new Error("Provide a message ID.");
  const response = await apiRequest(`/messages/${messageId}`);
  renderJsonOutput(messageOutput, response?.data ?? null, "Message not found.");
  setStatus("Loaded message details.", "success");
}

async function onUpdateMessage(formData) {
  const messageId = formData.get("messageId")?.trim();
  if (!messageId) throw new Error("Provide a message ID.");
  const text = formData.get("text")?.trim();
  const mediaFiles = parseJsonInput(formData.get("mediaJson"), []);

  const body = {};
  if (text) body.text = text;
  if (Array.isArray(mediaFiles) && mediaFiles.length > 0) {
    body.mediaFiles = mediaFiles;
  }

  if (Object.keys(body).length === 0) {
    throw new Error("Provide text or media to update.");
  }

  const response = await apiRequest(`/messages/${messageId}`, {
    method: "PATCH",
    body,
  });

  renderJsonOutput(messageOutput, response?.data ?? null, "Message updated.");
  setStatus("Message updated.", "success");
}

async function onDeleteMessage(formData) {
  const messageId = formData.get("messageId")?.trim();
  if (!messageId) throw new Error("Provide a message ID.");

  await apiRequest(`/messages/${messageId}`, {
    method: "DELETE",
  });
  setStatus("Message deleted.", "success");
  renderJsonOutput(messageOutput, null, "Message deleted or unavailable.");
}

async function onMarkMessageSeen(formData) {
  const messageId = formData.get("messageId")?.trim();
  if (!messageId) throw new Error("Provide a message ID.");

  await apiRequest(`/messages/${messageId}/seen`, {
    method: "PATCH",
  });
  setStatus("Marked message as seen.", "success");
}

async function loadNotifications(options = {}) {
  if (!state.token) {
    setStatus("Sign in to view notifications.", "error");
    return;
  }

  const { cursor = undefined, resetInputCursor = false } = options;
  const limitValue = Number(notificationLimitInput.value) || 10;
  const params = new URLSearchParams();
  params.set("limit", String(limitValue));

  if (cursor) {
    params.set("cursor", cursor);
  } else {
    const manualCursor = notificationCursorInput.value.trim();
    if (manualCursor) {
      params.set("cursor", manualCursor);
    }
  }

  try {
    const response = await apiRequest(`/notifications?${params.toString()}`);
    const notifications = Array.isArray(response?.data) ? response.data : [];
    state.nextNotificationCursor = response?.hasNextPage
      ? response?.cursor ?? null
      : null;
    renderNotifications(notifications);
    if (resetInputCursor) {
      notificationCursorInput.value = "";
    }
    setStatus(
      `Loaded ${notifications.length} notifications${
        response?.hasNextPage ? " (more available)" : ""
      }.`,
      "success"
    );
  } catch (error) {
    setStatus(`Failed to load notifications: ${error.message}`, "error");
  }
}

async function markNotificationAsRead(notificationId) {
  try {
    await apiRequest(`/notifications/${notificationId}/read`, {
      method: "PATCH",
    });
    setStatus("Notification marked as read.", "success");
    await loadNotifications();
  } catch (error) {
    setStatus(`Failed to mark notification: ${error.message}`, "error");
  }
}

async function handleMarkAllRead() {
  try {
    await apiRequest("/notifications/read-all", {
      method: "PATCH",
    });
    setStatus("All notifications marked as read.", "success");
    await loadNotifications();
  } catch (error) {
    setStatus(`Mark all read failed: ${error.message}`, "error");
  }
}

function wireEvents() {
  signUpForm.addEventListener("submit", handleSignUp);
  signInForm.addEventListener("submit", handleSignIn);
  logoutBtn.addEventListener("click", handleLogout);
  createPostForm.addEventListener("submit", handleCreatePost);
  refreshPostsBtn.addEventListener("click", () =>
    loadPosts({ resetInputCursor: true })
  );
  loadMorePostsBtn.addEventListener("click", () => {
    if (!state.nextPostCursor) {
      setStatus("No further posts available.", "info");
      return;
    }
    loadPosts({ cursor: state.nextPostCursor, append: true });
  });
  createCommentForm.addEventListener("submit", handleCreateComment);
  loadCommentsForm.addEventListener("submit", handleLoadComments);
  reactionForm.addEventListener("submit", handleReaction);
  removeReactionBtn.addEventListener("click", handleRemoveReaction);
  refreshNotificationsBtn.addEventListener("click", () =>
    loadNotifications({ resetInputCursor: true })
  );
  loadMoreNotificationsBtn.addEventListener("click", () => {
    if (!state.nextNotificationCursor) {
      setStatus("No further notifications available.", "info");
      return;
    }
    loadNotifications({ cursor: state.nextNotificationCursor });
  });
  markAllReadBtn.addEventListener("click", handleMarkAllRead);

  postsList.addEventListener("click", (event) => {
    const target = event.target;
    if (target instanceof HTMLElement && target.dataset.action === "use-post") {
      const postId = target.dataset.postId;
      setTargetPost(postId);
    }
  });

  notificationsList.addEventListener("click", async (event) => {
    const target = event.target;
    if (
      target instanceof HTMLElement &&
      target.dataset.action === "mark-read"
    ) {
      const notificationId = target.dataset.notificationId;
      if (notificationId) {
        await markNotificationAsRead(notificationId);
      }
    }
  });

  handleFormSubmit(fetchPostForm, onFetchPost);
  handleFormSubmit(updatePostForm, onUpdatePost);
  handleFormSubmit(postUploadMediaForm, onAppendPostMedia);
  handleFormSubmit(postReplaceMediaForm, onReplacePostMedia);
  handleFormSubmit(postDeleteMediaForm, onRemovePostMedia);
  handleFormSubmit(deletePostForm, onDeletePost);
  handleFormSubmit(fetchPostReactionsForm, onFetchPostReactions);
  handleFormSubmit(updateCommentForm, onUpdateComment);
  handleFormSubmit(deleteCommentForm, onDeleteComment);

  handleFormSubmit(currentUserProfileForm, async () => {
    await onLoadCurrentUser();
  });
  handleFormSubmit(searchUsersForm, onSearchUsers);
  handleFormSubmit(getUserByIdForm, onGetUserById);
  handleFormSubmit(updateUserForm, onUpdateUser);
  handleFormSubmit(uploadAvatarForm, onUploadAvatar);
  handleFormSubmit(uploadCoverForm, onUploadCover);

  handleFormSubmit(sendFriendRequestForm, onSendFriendRequest);
  handleFormSubmit(cancelFriendRequestForm, onCancelFriendRequest);
  handleFormSubmit(acceptFriendRequestForm, onAcceptFriendRequest);
  handleFormSubmit(rejectFriendRequestForm, onRejectFriendRequest);
  handleFormSubmit(unfriendForm, onUnfriend);
  handleFormSubmit(reloadFriendsForm, async () => {
    await refreshFriendLists({ silent: false });
  });

  handleFormSubmit(createPrivateConversationForm, onCreatePrivateConversation);
  handleFormSubmit(createGroupConversationForm, onCreateGroupConversation);
  handleFormSubmit(listConversationsForm, onListConversations);
  handleFormSubmit(getConversationForm, onGetConversation);
  handleFormSubmit(updateConversationForm, onUpdateConversation);
  handleFormSubmit(addParticipantsForm, onAddParticipants);
  handleFormSubmit(removeParticipantsForm, onRemoveParticipants);
  handleFormSubmit(deleteConversationForm, onDeleteConversation);

  handleFormSubmit(sendMessageForm, onSendMessage);
  handleFormSubmit(listMessagesForm, onListMessages);
  handleFormSubmit(getMessageForm, onGetMessage);
  handleFormSubmit(updateMessageForm, onUpdateMessage);
  handleFormSubmit(deleteMessageForm, onDeleteMessage);
  handleFormSubmit(markMessageSeenForm, onMarkMessageSeen);
}

restoreSession();
wireEvents();
if (state.token) {
  loadPosts({ resetInputCursor: true });
  loadNotifications({ resetInputCursor: true });
  setStatus("Ready. Restored previous session.", "info");
} else {
  setStatus("Ready. Sign in to start interacting with the API.");
}
