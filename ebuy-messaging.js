const EBUY_MESSAGE_KEY = 'ebuy_marketplace_conversations_v1';
const EBUY_SUPABASE_URL = 'https://nzsbvtepxuqheebdwtei.supabase.co';
const EBUY_SUPABASE_ANON_KEY = 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6Im56c2J2dGVweHVxaGVlYmR3dGVpIiwicm9sZSI6ImFub24iLCJpYXQiOjE3ODExMjc2NzgsImV4cCI6MjA5NjcwMzY3OH0.WZ5_6yX_pmHpO4DU4rtQpKgFXCSZrhVSi6CzaEYTWus';

const defaultConversations = [
  {
    id: 'iphone-13-mukisa',
    product: 'iPhone 13 - 128GB',
    category: 'Phones',
    seller: 'Mukisa Electronics',
    sellerPhone: '256700123456',
    buyer: 'John Mukisa',
    buyerPhone: '256701222333',
    status: 'active',
    unreadBuyer: 1,
    unreadSeller: 2,
    updatedAt: Date.now() - 5 * 60 * 1000,
    icon: 'fa-mobile-screen-button',
    messages: [
      { sender: 'buyer', text: 'Hi, is the iPhone still available?', at: Date.now() - 55 * 60 * 1000 },
      { sender: 'seller', text: 'Yes, it is available. Battery health is 92%.', at: Date.now() - 42 * 60 * 1000 },
      { sender: 'buyer', text: 'Can we meet tomorrow around Kisaasi?', at: Date.now() - 18 * 60 * 1000 },
      { sender: 'seller', text: 'Yes, tomorrow works. Would you like delivery or pickup?', at: Date.now() - 5 * 60 * 1000 }
    ]
  },
  {
    id: 'tomatoes-mama-sarah',
    product: 'Fresh Tomatoes 50kg',
    category: 'Agriculture',
    seller: 'Mama Sarah Sales',
    sellerPhone: '256777987654',
    buyer: 'Amina Okello',
    buyerPhone: '256772444111',
    status: 'pending',
    unreadBuyer: 0,
    unreadSeller: 1,
    updatedAt: Date.now() - 24 * 60 * 60 * 1000,
    icon: 'fa-seedling',
    messages: [
      { sender: 'buyer', text: 'Do you still have tomatoes available for tomorrow?', at: Date.now() - 28 * 60 * 60 * 1000 },
      { sender: 'seller', text: 'Yes. I can deliver tomorrow morning.', at: Date.now() - 24 * 60 * 60 * 1000 }
    ]
  },
  {
    id: 'dining-table-woodworks',
    product: 'Wooden Dining Table',
    category: 'Furniture',
    seller: 'Kampala Woodworks',
    sellerPhone: '256755120090',
    buyer: 'David Odoch',
    buyerPhone: '256706889900',
    status: 'closed',
    unreadBuyer: 0,
    unreadSeller: 0,
    updatedAt: Date.now() - 3 * 24 * 60 * 60 * 1000,
    icon: 'fa-couch',
    messages: [
      { sender: 'buyer', text: 'Can you deliver to Gulu?', at: Date.now() - 4 * 24 * 60 * 60 * 1000 },
      { sender: 'seller', text: 'Yes, delivery can be arranged for UGX 35,000.', at: Date.now() - 3 * 24 * 60 * 60 * 1000 }
    ]
  }
];

let supabaseWorks = true;
let realtimeChannel = null;

function getSupabaseClient() {
  if (window.mySupabase) return window.mySupabase;
  if (!window.supabase) return null;

  window.mySupabase = window.supabase.createClient(EBUY_SUPABASE_URL, EBUY_SUPABASE_ANON_KEY);
  return window.mySupabase;
}

async function getCurrentUserId() {
  const client = getSupabaseClient();
  if (!client) return null;

  const { data, error } = await client.auth.getUser();
  if (error || !data || !data.user) return null;
  return data.user.id;
}

function readLocalConversations() {
  const stored = localStorage.getItem(EBUY_MESSAGE_KEY);
  if (!stored) {
    localStorage.setItem(EBUY_MESSAGE_KEY, JSON.stringify(defaultConversations));
    return defaultConversations.slice();
  }

  try {
    const parsed = JSON.parse(stored);
    return Array.isArray(parsed) ? parsed : defaultConversations.slice();
  } catch (error) {
    localStorage.setItem(EBUY_MESSAGE_KEY, JSON.stringify(defaultConversations));
    return defaultConversations.slice();
  }
}

function writeLocalConversations(conversations) {
  localStorage.setItem(EBUY_MESSAGE_KEY, JSON.stringify(conversations));
}

function toIso(value) {
  if (!value) return new Date().toISOString();
  if (typeof value === 'number') return new Date(value).toISOString();
  return value;
}

function fromDbConversation(row, messagesByConversation) {
  return {
    id: row.id,
    product: row.product,
    category: row.category || 'Marketplace',
    seller: row.seller,
    sellerId: row.seller_id,
    sellerPhone: row.seller_phone,
    buyer: row.buyer,
    buyerId: row.buyer_id,
    buyerPhone: row.buyer_phone,
    status: row.status || 'active',
    unreadBuyer: row.unread_buyer || 0,
    unreadSeller: row.unread_seller || 0,
    updatedAt: Date.parse(row.updated_at || row.created_at || new Date().toISOString()),
    icon: row.icon || 'fa-box-open',
    messages: (messagesByConversation[row.id] || []).map(message => ({
      id: message.id,
      sender: message.sender,
      text: message.body,
      at: Date.parse(message.created_at || new Date().toISOString())
    }))
  };
}

function toDbConversation(conversation) {
  return {
    id: conversation.id,
    product: conversation.product,
    category: conversation.category,
    seller: conversation.seller,
    seller_id: conversation.sellerId || null,
    seller_phone: normalizePhone(conversation.sellerPhone),
    buyer: conversation.buyer,
    buyer_id: conversation.buyerId || null,
    buyer_phone: normalizePhone(conversation.buyerPhone),
    status: conversation.status || 'active',
    unread_buyer: conversation.unreadBuyer || 0,
    unread_seller: conversation.unreadSeller || 0,
    icon: conversation.icon || 'fa-box-open',
    updated_at: toIso(conversation.updatedAt)
  };
}

async function readSupabaseConversations() {
  const client = getSupabaseClient();
  if (!client || !supabaseWorks) return null;
  const currentUserId = await getCurrentUserId();
  if (!currentUserId) return null;

  const { data: conversations, error } = await client
    .from('conversations')
    .select('*')
    .order('updated_at', { ascending: false });

  if (error) {
    supabaseWorks = false;
    console.warn('Using local message storage. Supabase conversations table is unavailable:', error.message);
    return null;
  }

  const ids = (conversations || []).map(item => item.id);
  const messagesByConversation = {};

  if (ids.length) {
    const { data: messages, error: messageError } = await client
      .from('conversation_messages')
      .select('*')
      .in('conversation_id', ids)
      .order('created_at', { ascending: true });

    if (messageError) {
      supabaseWorks = false;
      console.warn('Using local message storage. Supabase messages table is unavailable:', messageError.message);
      return null;
    }

    (messages || []).forEach(message => {
      if (!messagesByConversation[message.conversation_id]) {
        messagesByConversation[message.conversation_id] = [];
      }
      messagesByConversation[message.conversation_id].push(message);
    });
  }

  return (conversations || []).map(row => fromDbConversation(row, messagesByConversation));
}

async function readConversations() {
  const supabaseConversations = await readSupabaseConversations();
  if (supabaseConversations) {
    writeLocalConversations(supabaseConversations);
    return supabaseConversations;
  }
  return readLocalConversations();
}

async function upsertConversation(conversation) {
  const client = getSupabaseClient();
  if (!client || !supabaseWorks) return false;

  const { error } = await client
    .from('conversations')
    .upsert(toDbConversation(conversation), { onConflict: 'id' });

  if (error) {
    supabaseWorks = false;
    console.warn('Could not save conversation to Supabase:', error.message);
    return false;
  }

  return true;
}

async function insertMessage(conversationId, message) {
  const client = getSupabaseClient();
  if (!client || !supabaseWorks || message.sender === 'system') return false;
  const senderUserId = await getCurrentUserId();

  const { error } = await client
    .from('conversation_messages')
    .insert({
      conversation_id: conversationId,
      sender_user_id: senderUserId,
      sender: message.sender,
      body: message.text,
      created_at: toIso(message.at)
    });

  if (error) {
    supabaseWorks = false;
    console.warn('Could not save message to Supabase:', error.message);
    return false;
  }

  return true;
}

function formatRelativeTime(timestamp) {
  const diff = Date.now() - Number(timestamp || Date.now());
  const minute = 60 * 1000;
  const hour = 60 * minute;
  const day = 24 * hour;

  if (diff < minute) return 'Just now';
  if (diff < hour) return `${Math.floor(diff / minute)} min ago`;
  if (diff < day) return `${Math.floor(diff / hour)} hr ago`;
  if (diff < 2 * day) return 'Yesterday';
  return `${Math.floor(diff / day)} days ago`;
}

function getInitials(name) {
  return String(name || 'EU')
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map(part => part.charAt(0).toUpperCase())
    .join('') || 'EU';
}

function normalizePhone(phone) {
  const digits = String(phone || '').replace(/\D/g, '');
  if (!digits) return '256700123456';
  if (digits.startsWith('256')) return digits;
  return `256${digits.replace(/^0/, '')}`;
}

function createConversationId(title, seller) {
  return `${title}-${seller}`.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/(^-|-$)/g, '');
}

async function createConversationFromProduct(product) {
  const title = product.title || 'Marketplace item';
  const seller = product.seller || product.seller_name || 'E-Buy Seller';
  const id = createConversationId(title, seller);
  const conversations = await readConversations();
  const currentUserId = await getCurrentUserId();
  let conversation = conversations.find(item => item.id === id);

  if (!conversation) {
    const firstMessage = {
      sender: 'buyer',
      text: `Hello, I am interested in ${title}. Is it still available?`,
      at: Date.now()
    };

    conversation = {
      id,
      product: title,
      category: product.category || 'Marketplace',
      seller,
      sellerId: product.sellerUserId || product.user_id || null,
      sellerPhone: normalizePhone(product.whatsapp || product.sellerPhone),
      buyer: product.buyer || 'John Mukisa',
      buyerId: currentUserId,
      buyerPhone: normalizePhone(product.buyerPhone || '0701222333'),
      status: 'active',
      unreadBuyer: 0,
      unreadSeller: 1,
      updatedAt: Date.now(),
      icon: product.icon || 'fa-box-open',
      messages: [firstMessage]
    };

    conversations.unshift(conversation);
    writeLocalConversations(conversations);
    if (await upsertConversation(conversation)) {
      await insertMessage(conversation.id, firstMessage);
    }
  }

  return conversation;
}

function statusClasses(status) {
  if (status === 'closed') return 'bg-gray-100 text-gray-600';
  if (status === 'pending') return 'bg-yellow-100 text-yellow-800';
  return 'bg-green-100 text-green-700';
}

async function renderMessagingApp(role) {
  const state = {
    role,
    selectedId: new URLSearchParams(window.location.search).get('chat'),
    filter: 'all',
    conversations: []
  };

  const list = document.getElementById('conversationList');
  const chat = document.getElementById('chatPanel');
  const empty = document.getElementById('emptyState');
  const search = document.getElementById('conversationSearch');
  const statusFilter = document.getElementById('statusFilter');
  const composer = document.getElementById('messageInput');
  const sendButton = document.getElementById('sendButton');
  const quickReplies = document.querySelectorAll('[data-quick-reply]');

  list.innerHTML = `
    <div class="p-6 text-center text-gray-500">
      <div class="w-8 h-8 border-4 border-green-600 border-t-transparent rounded-full animate-spin mx-auto mb-3"></div>
      <p class="font-medium">Loading conversations...</p>
    </div>
  `;

  async function reloadFromStorage() {
    state.conversations = await readConversations();
    render();
  }

  async function saveAndRender() {
    const conversation = currentConversation();
    writeLocalConversations(state.conversations);
    if (conversation) await upsertConversation(conversation);
    render();
  }

  function visibleConversations() {
    const term = (search.value || '').toLowerCase().trim();
    return state.conversations
      .filter(conv => state.filter === 'all' || conv.status === state.filter)
      .filter(conv => {
        const contact = role === 'buyer' ? conv.seller : conv.buyer;
        return !term || [contact, conv.product, conv.category].join(' ').toLowerCase().includes(term);
      })
      .sort((a, b) => Number(b.updatedAt || 0) - Number(a.updatedAt || 0));
  }

  function currentConversation() {
    const visible = visibleConversations();
    if (!state.selectedId && visible.length) state.selectedId = visible[0].id;
    return state.conversations.find(conv => conv.id === state.selectedId) || visible[0];
  }

  function unreadFor(conv) {
    return role === 'buyer' ? conv.unreadBuyer : conv.unreadSeller;
  }

  function renderSummary() {
    const totalUnread = state.conversations.reduce((sum, conv) => sum + unreadFor(conv), 0);
    document.getElementById('conversationTotal').textContent = `${state.conversations.length} conversations`;
    document.getElementById('unreadTotal').textContent = `${totalUnread} unread`;
  }

  function renderList() {
    const conversations = visibleConversations();
    list.innerHTML = '';

    if (!conversations.length) {
      list.innerHTML = `
        <div class="p-6 text-center text-gray-500">
          <i class="fa-regular fa-message text-3xl mb-3 text-gray-300"></i>
          <p class="font-medium">No conversations found</p>
        </div>
      `;
      return;
    }

    conversations.forEach(conv => {
      const contact = role === 'buyer' ? conv.seller : conv.buyer;
      const lastMessage = conv.messages[conv.messages.length - 1];
      const unread = unreadFor(conv);
      const card = document.createElement('button');
      card.type = 'button';
      card.className = `w-full text-left p-4 hover:bg-gray-50 border-b border-gray-100 transition ${conv.id === state.selectedId ? 'bg-green-50' : 'bg-white'}`;
      card.innerHTML = `
        <div class="flex gap-3">
          <div class="w-12 h-12 rounded-2xl bg-green-100 text-green-700 flex items-center justify-center flex-shrink-0">
            <i class="fa-solid ${conv.icon || 'fa-box-open'}"></i>
          </div>
          <div class="min-w-0 flex-1">
            <div class="flex items-start justify-between gap-2">
              <p class="font-bold text-gray-900 truncate">${contact}</p>
              <span class="text-[11px] text-gray-400 whitespace-nowrap">${formatRelativeTime(conv.updatedAt)}</span>
            </div>
            <p class="text-sm text-green-700 truncate">${conv.product}</p>
            <p class="text-sm text-gray-500 truncate mt-1">${lastMessage ? lastMessage.text : 'No messages yet'}</p>
            <div class="mt-2 flex items-center justify-between">
              <span class="text-[11px] font-bold px-2 py-1 rounded-full ${statusClasses(conv.status)}">${conv.status}</span>
              ${unread ? `<span class="bg-green-600 text-white text-xs font-bold min-w-6 h-6 px-2 rounded-full flex items-center justify-center">${unread}</span>` : ''}
            </div>
          </div>
        </div>
      `;
      card.addEventListener('click', async () => {
        state.selectedId = conv.id;
        if (role === 'buyer') conv.unreadBuyer = 0;
        else conv.unreadSeller = 0;
        await saveAndRender();
      });
      list.appendChild(card);
    });
  }

  function renderChat() {
    const conv = currentConversation();
    if (!conv) {
      chat.classList.add('hidden');
      empty.classList.remove('hidden');
      empty.classList.add('flex');
      return;
    }

    chat.classList.remove('hidden');
    empty.classList.add('hidden');
    empty.classList.remove('flex');

    const contact = role === 'buyer' ? conv.seller : conv.buyer;
    const phone = role === 'buyer' ? conv.sellerPhone : conv.buyerPhone;
    const subline = role === 'buyer' ? 'Seller' : 'Buyer';
    const whatsappText = encodeURIComponent(`Hello ${contact}, I am following up about ${conv.product} on E-Buy Uganda.`);
    const messages = document.getElementById('messagesWindow');

    document.getElementById('chatContactName').textContent = contact;
    document.getElementById('chatProduct').textContent = conv.product;
    document.getElementById('chatSubline').textContent = `${subline} - ${conv.status}`;
    document.getElementById('chatAvatar').textContent = getInitials(contact);
    document.getElementById('whatsappLink').href = `https://wa.me/${normalizePhone(phone)}?text=${whatsappText}`;
    document.getElementById('statusPill').textContent = conv.status;
    document.getElementById('statusPill').className = `text-xs font-bold px-3 py-1 rounded-full ${statusClasses(conv.status)}`;

    messages.innerHTML = conv.messages.map(message => {
      const mine = message.sender === role;
      const system = message.sender === 'system';
      if (system) {
        return `<div class="text-center text-xs text-gray-400">${message.text}</div>`;
      }

      return `
        <div class="flex ${mine ? 'justify-end' : 'justify-start'}">
          <div class="max-w-[82%] rounded-2xl px-4 py-3 ${mine ? 'bg-green-600 text-white rounded-br-sm' : 'bg-white text-gray-800 border border-gray-100 rounded-bl-sm'}">
            <p class="leading-relaxed">${message.text}</p>
            <p class="mt-1 text-[11px] ${mine ? 'text-green-100' : 'text-gray-400'}">${formatRelativeTime(message.at)}</p>
          </div>
        </div>
      `;
    }).join('');

    messages.scrollTop = messages.scrollHeight;
  }

  async function sendMessage(text) {
    const body = (text || composer.value || '').trim();
    const conv = currentConversation();
    if (!body || !conv) return;

    const message = { sender: role, text: body, at: Date.now() };
    conv.messages.push(message);
    conv.updatedAt = Date.now();
    conv.status = conv.status === 'closed' ? 'active' : conv.status;
    if (role === 'buyer') conv.unreadSeller += 1;
    else conv.unreadBuyer += 1;
    composer.value = '';
    writeLocalConversations(state.conversations);
    await upsertConversation(conv);
    await insertMessage(conv.id, message);
    render();
  }

  function render() {
    renderSummary();
    renderList();
    renderChat();
  }

  function subscribeToRealtime() {
    const client = getSupabaseClient();
    if (!client || !supabaseWorks || realtimeChannel) return;

    realtimeChannel = client
      .channel(`ebuy-messages-${role}`)
      .on('postgres_changes', { event: '*', schema: 'public', table: 'conversations' }, reloadFromStorage)
      .on('postgres_changes', { event: '*', schema: 'public', table: 'conversation_messages' }, reloadFromStorage)
      .subscribe();
  }

  search.addEventListener('input', render);
  statusFilter.addEventListener('change', () => {
    state.filter = statusFilter.value;
    state.selectedId = '';
    render();
  });
  sendButton.addEventListener('click', () => sendMessage());
  composer.addEventListener('keydown', event => {
    if (event.key === 'Enter') sendMessage();
  });
  quickReplies.forEach(button => {
    button.addEventListener('click', () => sendMessage(button.dataset.quickReply));
  });
  document.getElementById('closeConversation').addEventListener('click', async () => {
    const conv = currentConversation();
    if (!conv) return;
    conv.status = conv.status === 'closed' ? 'active' : 'closed';
    conv.messages.push({
      sender: 'system',
      text: conv.status === 'closed' ? 'Conversation marked as closed.' : 'Conversation reopened.',
      at: Date.now()
    });
    conv.updatedAt = Date.now();
    await saveAndRender();
  });

  await reloadFromStorage();
  subscribeToRealtime();
}

window.EBuyMessages = {
  createConversationFromProduct,
  init: renderMessagingApp
};
