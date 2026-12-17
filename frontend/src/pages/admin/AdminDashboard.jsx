import React, { useState, useEffect } from 'react';
import { useNavigate, useLocation } from 'react-router-dom';
import {
  Trophy, Handshake, Calendar, LogOut, Loader2, Menu, X,
  FileText, PlusCircle, Award, Users, Video, Search,
  Download, Eye, Edit, Trash2, CheckCircle, Star, RefreshCw, Mic,
  LayoutDashboard, Activity, Share2, MessageSquare, Clock, Ticket, Briefcase,
  BookUser, Shield, Building2, ChevronRight, ChevronDown, ExternalLink,
  History, Network, Megaphone, Coins, HeartPulse, Bell, Tag,
  XCircle, Filter, BarChart3, ArrowLeft
} from 'lucide-react';
import RichTextEditor from '../../components/RichTextEditor';
import AppWebSwitcher from '../../components/AppWebSwitcher';
import PostsManager from '../../components/admin/PostsManager';
import './AdminDashboard.css';

const isProduction = window.location.hostname !== 'localhost' && window.location.hostname !== '127.0.0.1';
const API_PREFIX = isProduction ? '' : `http://${window.location.hostname}:5000`;

const getAdminToken = () => localStorage.getItem('adminToken') || localStorage.getItem('fem_token') || localStorage.getItem('token') || localStorage.getItem('authToken') || '';

const resolvePhotoUrl = (url) => {
  if (!url) return null;
  if (url.startsWith('http') || url.startsWith('/images/')) return url;
  if (url.startsWith('/uploads/')) return `${API_PREFIX}/api${url}`;
  return `${API_PREFIX}${url}`;
};

const RAW_APP_ADMIN_ORIGIN = (import.meta.env.VITE_APP_ADMIN_ORIGIN || 'https://dev.fempreneur.club').replace(/\/$/, '');
const APP_ADMIN_ORIGIN = RAW_APP_ADMIN_ORIGIN === window.location.origin
  ? 'https://dev.fempreneur.club'
  : RAW_APP_ADMIN_ORIGIN;

const APP_NAV_ITEMS = [
  { id: 'app-dashboard', label: 'Dashboard', route: '/admin/app/dashboard', extPath: '/admin/dashboard', icon: <LayoutDashboard size={18} /> },
  {
    id: 'app-activities',
    label: 'Activities',
    icon: <Activity size={18} />,
    children: [
      { id: 'app-activities-all', label: 'All Activities', route: '/admin/app/activities', extPath: '/admin/activities' },
    ],
  },
  { id: 'app-referral-report', label: 'Referral Report', route: '/admin/app/referral-report', extPath: '/admin/referral-report', icon: <Share2 size={18} /> },
  {
    id: 'app-posts',
    label: 'Posts & Timeline',
    icon: <MessageSquare size={18} />,
    children: [
      { id: 'app-posts-all', label: 'All Posts', route: '/admin/app/posts', extPath: '/admin/posts' },
      { id: 'app-timeline', label: 'Timeline Feed', route: '/admin/app/timeline', extPath: '/admin/posts/timeline' },
      { id: 'app-reported-posts', label: 'Reported Posts', route: '/admin/app/reported-posts', extPath: '/admin/posts/reported' },
    ],
  },
  {
    id: 'app-pending-requests',
    label: 'Pending Requests',
    icon: <Clock size={18} />,
    children: [
      { id: 'app-peer-requests', label: 'Peer Registration Requests', route: '/admin/app/pending-requests', extPath: '/admin/pending-requests' },
    ],
  },
  { id: 'app-support-tickets', label: 'Support Tickets', route: '/admin/app/support-tickets', extPath: '/admin/support-tickets', icon: <Ticket size={18} /> },
  {
    id: 'app-events-mgmt',
    label: 'Events Management',
    icon: <Calendar size={18} />,
    children: [
      { id: 'app-events-all', label: 'All App Events', route: '/admin/app/events', extPath: '/admin/events' },
      { id: 'app-events-create', label: '+ Create Event', route: '/admin/app/events/create', extPath: '/admin/events/create' },
    ],
  },
  {
    id: 'app-brand-partners',
    label: 'Brand Partners',
    icon: <Briefcase size={18} />,
    children: [
      { id: 'app-brand-partners-list', label: 'All Brand Partners', route: '/admin/app/brand-partners', extPath: '/admin/brand-partners' },
      { id: 'app-brand-partners-add', label: '+ Add Brand Partner', route: '/admin/app/brand-partners/create', extPath: '/admin/brand-partners/create' },
    ],
  },
  { id: 'app-peers', label: 'Peers', route: '/admin/app/peers', extPath: '/admin/users', icon: <Users size={18} /> },
  { id: 'app-unity-contacts', label: 'Unity Contacts', route: '/admin/app/unity-contacts', extPath: '/admin/contacts', icon: <BookUser size={18} /> },
  { id: 'app-leadership', label: 'Leadership', route: '/admin/app/leadership', extPath: '/admin/users', icon: <Shield size={18} /> },
  { id: 'app-industries', label: 'Industries', route: '/admin/app/industries', extPath: '/admin/categories', icon: <Building2 size={18} /> },
  { id: 'app-login-history', label: 'Login History', route: '/admin/app/login-history', extPath: '/admin/login-history', icon: <History size={18} /> },
  { id: 'app-circles', label: 'Circles', route: '/admin/app/circles', extPath: '/admin/circles', icon: <Network size={18} /> },
  { id: 'app-circulars', label: 'Circulars', route: '/admin/app/circulars', extPath: '/admin/circulars', icon: <Megaphone size={18} /> },
  { id: 'app-coins', label: 'Coins', route: '/admin/app/coins', extPath: '/admin/coins', icon: <Coins size={18} /> },
  { id: 'app-life-impact', label: 'Life Impact', route: '/admin/app/life-impact', extPath: '/admin/life-impact', icon: <HeartPulse size={18} /> },
  {
    id: 'app-notifications-email',
    label: 'Notifications & Email',
    icon: <Bell size={18} />,
    children: [
      { id: 'app-notifications', label: 'Circulars & Notifications', route: '/admin/app/notifications', extPath: '/admin/circulars' },
    ],
  },
  { id: 'app-circle-categories', label: 'Circle Categories', route: '/admin/app/circle-categories', extPath: '/admin/categories', icon: <Tag size={18} /> },
  { id: 'app-ads', label: 'Ads', route: '/admin/app/ads', extPath: '/admin/ads', icon: <Megaphone size={18} /> },
];

const findAppItemById = (id) => {
  for (const item of APP_NAV_ITEMS) {
    if (item.id === id) return item;
    if (item.children) {
      const child = item.children.find((ch) => ch.id === id);
      if (child) return { ...child, parentLabel: item.label };
    }
  }
  return APP_NAV_ITEMS[0];
};

const findAppItemByPath = (pathname) => {
  for (const item of APP_NAV_ITEMS) {
    if (item.route && pathname === item.route) return { item, parentId: null };
    if (item.children) {
      const child = item.children.find((ch) => ch.route === pathname);
      if (child) return { item: child, parentId: item.id };
    }
  }
  return null;
};

export default function AdminDashboard() {
  const location = useLocation();
  const [adminModule, setAdminModule] = useState(() => {
    if (location.pathname.startsWith('/admin/app') || location.pathname.startsWith('/admin/login')) return 'app';
    return 'web';
  });
  const [activeTab, setActiveTab] = useState(() => localStorage.getItem('fem_admin_web_tab') || 'nominations');
  const [activeAppTab, setActiveAppTab] = useState(() => {
    const matched = findAppItemByPath(location.pathname);
    return matched ? matched.item.id : (localStorage.getItem('fem_admin_app_tab') || 'app-dashboard');
  });
  const [expandedAppMenus, setExpandedAppMenus] = useState(() => {
    const matched = findAppItemByPath(location.pathname);
    return matched?.parentId ? [matched.parentId] : [];
  });
  const [appIframeKey, setAppIframeKey] = useState(0);
  const [isAppAuthed, setIsAppAuthed] = useState(() => sessionStorage.getItem('fem_app_authed') === '1');
  const appIframeLoadCountRef = React.useRef(0);
  const [data, setData] = useState([]);
  const [isLoading, setIsLoading] = useState(true);
  const [isSidebarOpen, setIsSidebarOpen] = useState(true);
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const navigate = useNavigate();

  const user = JSON.parse(localStorage.getItem('adminUser') || localStorage.getItem('fem_user') || '{"name":"Trushali","email":"worktrushalijambukiya@gmail.com","role":"superadmin"}');

  const [selectedIds, setSelectedIds] = useState([]);
  const [selectedRecord, setSelectedRecord] = useState(null);
  const [isEditing, setIsEditing] = useState(false);
  const [editForm, setEditForm] = useState({});

  // Filters & Sorting (matching Greenpreneur)
  const [statusFilter, setStatusFilter] = useState('all');
  const [sortBy, setSortBy] = useState('newest');
  const [searchQuery, setSearchQuery] = useState('');
  const [viewedKeys, setViewedKeys] = useState([]);
  const [nominationSubTab, setNominationSubTab] = useState('nominations');
  const [nominationCategoryFilter, setNominationCategoryFilter] = useState('all');
  const [nominationSubCategoryFilter, setNominationSubCategoryFilter] = useState('all');
  const [nominationAwardType, setNominationAwardType] = useState('all');
  const [postsSection, setPostsSection] = useState('all');
  const [postsMenuOpen, setPostsMenuOpen] = useState(true);
  const [navHistory, setNavHistory] = useState([]);
  const isGoingBackRef = React.useRef(false);

  // Form States for other tabs
  const [newWinnerForm, setNewWinnerForm] = useState({
    nominee_name: '', business_name: '', category: 'Woman Entrepreneur of the Year', award_year: '2026', website_link: '', city: 'Ahmedabad', description: '', profilePicture: null
  });
  const [winnerSubmitting, setWinnerSubmitting] = useState(false);
  const [winnerPreview, setWinnerPreview] = useState(null);
  const [winnerSuccessMsg, setWinnerSuccessMsg] = useState('');
  const [showInlineLoginModal, setShowInlineLoginModal] = useState(false);
  const [inlineLoginForm, setInlineLoginForm] = useState({ email: '', password: '' });
  const [inlineLoginError, setInlineLoginError] = useState('');
  const [inlineLoginSubmitting, setInlineLoginSubmitting] = useState(false);
  const [previewWinner, setPreviewWinner] = useState(null);
  const [winnerYearFilter, setWinnerYearFilter] = useState('all');
  const [winnersPage, setWinnersPage] = useState(1);
  const WINNERS_PER_PAGE = 10;
  const [newSpeakerForm, setNewSpeakerForm] = useState({
    name: '', designation: '', company: '', category: 'Keynote & Jury', description: '', event_edition: 'Fempreneur 2027', display_order: 0, is_active: 1, profilePicture: null
  });
  const [speakerSubmitting, setSpeakerSubmitting] = useState(false);
  const [speakerPreview, setSpeakerPreview] = useState(null);
  const [editingSpeaker, setEditingSpeaker] = useState(null);
  const [editSpeakerPreview, setEditSpeakerPreview] = useState(null);
  const [previewSpeaker, setPreviewSpeaker] = useState(null);
  const [speakerStatusFilter, setSpeakerStatusFilter] = useState('all');
  const [speakersPage, setSpeakersPage] = useState(1);
  const SPEAKERS_PER_PAGE = 10;
  const [newEntityForm, setNewEntityForm] = useState({
    name: '', role: '', org: '', tags: '', bio: ''
  });
  const [blogTitle, setBlogTitle] = useState('');
  const [blogCategory, setBlogCategory] = useState('Leadership');
  const [blogContent, setBlogContent] = useState('');

  // Load viewed keys from localStorage
  useEffect(() => {
    try {
      const stored = localStorage.getItem('fem_admin_viewed_keys');
      if (stored) setViewedKeys(JSON.parse(stored));
    } catch (err) {
      console.error('Error loading viewed keys:', err);
    }
  }, []);

  const markAsRead = (key) => {
    if (!viewedKeys.includes(key)) {
      const updated = [...viewedKeys, key];
      setViewedKeys(updated);
      localStorage.setItem('fem_admin_viewed_keys', JSON.stringify(updated));
    }
  };

  const handleMarkAllRead = () => {
    const keysToAdd = data.map(row => `${activeTab}-${row.id}`);
    const updated = Array.from(new Set([...viewedKeys, ...keysToAdd]));
    setViewedKeys(updated);
    localStorage.setItem('fem_admin_viewed_keys', JSON.stringify(updated));
  };

  useEffect(() => {
    setSelectedIds([]);
    setSearchQuery('');
    setStatusFilter('all');
    setSortBy('newest');
    setSelectedRecord(null);
    setIsEditing(false);
    setWinnersPage(1);
    setWinnerYearFilter('all');
    setNominationSubTab('nominations');
    setNominationCategoryFilter('all');
    setNominationSubCategoryFilter('all');
    setNominationAwardType('all');
  }, [activeTab]);

  const handleLogout = () => {
    localStorage.removeItem('adminToken');
    localStorage.removeItem('adminUser');
    localStorage.removeItem('fem_token');
    localStorage.removeItem('fem_user');
    sessionStorage.removeItem('fem_app_authed');
    setIsAppAuthed(false);
    appIframeLoadCountRef.current = 0;
    navigate('/admin/login', { replace: true });
  };

  // Fetch Data for Active Tab with resilient fallback
  const fetchData = async (tabId) => {
    if (['posts', 'add-winner', 'add-speaker', 'add-blog', 'add-voice-video', 'add-gallery-sponsor', 'add-partner', 'add-jury'].includes(tabId)) {
      setIsLoading(false);
      return;
    }

    setIsLoading(true);
    try {
      const token = getAdminToken();

      let endpoint = '';
      if (tabId === 'nominations') endpoint = 'nominations';
      else if (tabId === 'winners') endpoint = 'winners';
      else if (tabId === 'speakers') endpoint = 'speakers';
      else if (tabId === 'events') endpoint = 'event-registrations';
      else if (tabId === 'sponsorships') endpoint = 'sponsorships';
      else if (tabId === 'membership' || tabId === 'community-members') endpoint = 'community-applications';
      else if (tabId === 'gallery-sponsors') endpoint = 'gallery-sponsors';
      else if (tabId === 'partners') endpoint = 'partners';
      else if (tabId === 'jury') endpoint = 'speakers';
      else if (tabId === 'blogs') endpoint = 'blogs';
      else if (tabId === 'voice-videos') endpoint = 'voice-videos';
      else endpoint = `inquiries?type=${tabId}`;

      let fetchedData = null;
      try {
        const response = await fetch(`${API_PREFIX}/api/admin/${endpoint}`, {
          headers: token ? { 'Authorization': `Bearer ${token}` } : {}
        });
        const result = await response.json();
        if (result.success && Array.isArray(result.data)) {
          fetchedData = result.data;
        }
      } catch (err) {
        console.warn('Admin API query error:', err.message);
      }

      // Resilient fallback for nominations if admin endpoint fails or is unauthorized
      if (!fetchedData && tabId === 'nominations') {
        try {
          const pubRes = await fetch(`${API_PREFIX}/api/nominations`);
          const pubResult = await pubRes.json();
          if (pubResult.success && Array.isArray(pubResult.data)) {
            fetchedData = pubResult.data;
          }
        } catch (pubErr) {
          console.warn('Public nominations fetch fallback error:', pubErr.message);
        }
      }

      // Resilient fallback for winners if admin endpoint returns 401 (e.g., before Web JWT sign-in)
      if (!fetchedData && tabId === 'winners') {
        try {
          const pubRes = await fetch(`${API_PREFIX}/api/web/winners/public`);
          const pubResult = await pubRes.json();
          if (pubResult.success && Array.isArray(pubResult.data)) {
            fetchedData = pubResult.data;
          }
        } catch (pubErr) {
          console.warn('Public winners fetch fallback error:', pubErr.message);
        }
      }

      // Resilient fallback for speakers/jury if admin endpoint returns 401 (e.g., before Web JWT sign-in)
      if (!fetchedData && (tabId === 'speakers' || tabId === 'jury')) {
        try {
          const pubRes = await fetch(`${API_PREFIX}/api/web/speakers/public`);
          const pubResult = await pubRes.json();
          if (pubResult.success && Array.isArray(pubResult.data)) {
            fetchedData = pubResult.data;
          }
        } catch (pubErr) {
          console.warn('Public speakers fetch fallback error:', pubErr.message);
        }
      }

      setData(fetchedData || []);
    } catch (err) {
      console.warn('Data fetch error:', err.message);
      setData([]);
    } finally {
      setIsLoading(false);
    }
  };

  useEffect(() => {
    if (isGoingBackRef.current) {
      isGoingBackRef.current = false;
      return;
    }
    const entry = {
      module: adminModule,
      tab: activeTab,
      subTab: nominationSubTab,
      appTab: activeAppTab,
      path: location.pathname,
    };
    setNavHistory((prev) => {
      const last = prev[prev.length - 1];
      if (
        last &&
        last.module === entry.module &&
        last.tab === entry.tab &&
        last.subTab === entry.subTab &&
        last.appTab === entry.appTab &&
        last.path === entry.path
      ) {
        return prev;
      }
      return [...prev.slice(-29), entry];
    });
  }, [adminModule, activeTab, nominationSubTab, activeAppTab, location.pathname]);

  const handleGoBack = () => {
    if (navHistory.length > 1) {
      const target = navHistory[navHistory.length - 2];
      isGoingBackRef.current = true;
      setNavHistory((prev) => prev.slice(0, -1));
      setAdminModule(target.module);
      setActiveTab(target.tab);
      setNominationSubTab(target.subTab || 'nominations');
      if (target.appTab) setActiveAppTab(target.appTab);
      if (target.path && target.path !== location.pathname) {
        navigate(target.path);
      }
    } else {
      navigate(-1);
    }
  };

  useEffect(() => {
    localStorage.setItem('fem_admin_module', adminModule);
  }, [adminModule]);

  useEffect(() => {
    localStorage.setItem('fem_admin_web_tab', activeTab);
  }, [activeTab]);

  useEffect(() => {
    localStorage.setItem('fem_admin_app_tab', activeAppTab);
  }, [activeAppTab]);

  useEffect(() => {
    localStorage.setItem('fem_admin_app_expanded', JSON.stringify(expandedAppMenus));
  }, [expandedAppMenus]);

  useEffect(() => {
    if (location.pathname.startsWith('/admin/app') || location.pathname.startsWith('/admin/login')) {
      setAdminModule('app');
      const matched = findAppItemByPath(location.pathname);
      if (matched) {
        setActiveAppTab(matched.item.id);
        if (matched.parentId) {
          setExpandedAppMenus((prev) => (prev.includes(matched.parentId) ? prev : [...prev, matched.parentId]));
        }
      }
    } else if (
      location.pathname === '/admin' ||
      location.pathname === '/admin/' ||
      location.pathname === '/admin/dashboard' ||
      location.pathname === '/admin/deshbord' ||
      location.pathname.startsWith('/admin/web')
    ) {
      setAdminModule('web');
    }
  }, [location.pathname]);

  const handleModuleSwitch = (mode) => {
    setAdminModule(mode);
    localStorage.setItem('fem_admin_module', mode);
    if (mode === 'web') {
      navigate('/admin/web');
    } else {
      const target = findAppItemById(activeAppTab);
      navigate(target?.route || '/admin/app/dashboard');
    }
    setMobileMenuOpen(false);
  };

  const toggleAppSubmenu = (menuId) => {
    setExpandedAppMenus((prev) =>
      prev.includes(menuId) ? prev.filter((id) => id !== menuId) : [...prev, menuId]
    );
  };

  useEffect(() => {
    if (isAppAuthed && adminModule === 'web') {
      fetchData(activeTab);
    }
  }, [activeTab, adminModule, isAppAuthed]);

  // Main Navigation Sections matching Greenpreneur Sidebar Structure
  const mainNavItems = [
    { id: 'nominations', label: 'Award Nominations', icon: <Trophy size={18} /> },
    { id: 'posts', label: 'Posts', icon: <FileText size={18} /> },
    { id: 'winners', label: 'Winners List', icon: <Award size={18} /> },
    { id: 'jury', label: 'Manage Speakers & Jury', icon: <Users size={18} /> },
    { id: 'blogs', label: 'Manage Blogs', icon: <FileText size={18} /> },
    { id: 'events', label: 'Event Passes', icon: <Calendar size={18} /> },
    { id: 'community-members', label: 'Community Members', icon: <Users size={18} /> },
  ];

  const tabTitles = {
    'add-winner': '+ Add New Winner',
    'add-speaker': '+ Add New Speaker',
    'add-gallery-sponsor': '+ Add Sponsor',
    'add-jury': '+ Add Speakers & Jury',
    'add-partner': '+ Add Partner',
  };

  // Processed Data (Search, Filter, Sort)
  const processedData = data.filter((row) => {
    // Status Filter
    if (statusFilter !== 'all') {
      const rowStatus = (row.status || 'pending').toLowerCase();
      if (statusFilter === 'pending') {
        if (rowStatus !== 'pending' && rowStatus !== 'submitted' && rowStatus !== '') return false;
      } else if (rowStatus !== statusFilter.toLowerCase()) {
        return false;
      }
    }

    // Nominations-specific filters
    if (activeTab === 'nominations') {
      if (nominationCategoryFilter !== 'all') {
        const catVal = (row.category_name || row.category || '').trim();
        if (catVal !== nominationCategoryFilter) return false;
      }
      if (nominationSubCategoryFilter !== 'all') {
        const subVal = (row.sub_category || row.award_year || row.track || '').trim();
        if (subVal !== nominationSubCategoryFilter) return false;
      }
      if (nominationAwardType !== 'all') {
        const isRatedRow = (row.track || '').toLowerCase() === 'rated';
        if (nominationAwardType === 'rated' && !isRatedRow) return false;
        if (nominationAwardType === 'honorary' && isRatedRow) return false;
      }
    }

    // Text Search
    if (searchQuery.trim()) {
      const q = searchQuery.toLowerCase().trim();
      const name = (row.nominee_name || row.founder_name || row.name || '').toLowerCase();
      const company = (row.business_name || row.venture_name || row.company || '').toLowerCase();
      const email = (row.email || '').toLowerCase();
      const phone = String(row.phone || row.mobile || '').toLowerCase();
      const city = (row.city || '').toLowerCase();
      const cat = (row.category_name || row.category || '').toLowerCase();
      const appNo = `fem-${row.award_year || '2026'}-${String(row.id || '').padStart(5, '0')}`.toLowerCase();
      return name.includes(q) || company.includes(q) || email.includes(q) || phone.includes(q) || city.includes(q) || cat.includes(q) || appNo.includes(q);
    }

    return true;
  }).sort((a, b) => {
    if (sortBy === 'newest') {
      return new Date(b.created_at || 0) - new Date(a.created_at || 0);
    }
    if (sortBy === 'oldest') {
      return new Date(a.created_at || 0) - new Date(b.created_at || 0);
    }
    if (sortBy === 'name') {
      const nameA = (a.nominee_name || a.founder_name || a.name || '').toLowerCase();
      const nameB = (b.nominee_name || b.founder_name || b.name || '').toLowerCase();
      return nameA.localeCompare(nameB);
    }
    if (sortBy === 'votes') {
      return (Number(b.public_votes) || 0) - (Number(a.public_votes) || 0);
    }
    return 0;
  });

  const handleSelectAll = (e) => {
    if (e.target.checked) {
      setSelectedIds(processedData.map((r) => String(r.id)));
    } else {
      setSelectedIds([]);
    }
  };

  const handleToggleRow = (id) => {
    const sId = String(id);
    if (selectedIds.includes(sId)) {
      setSelectedIds(selectedIds.filter((item) => item !== sId));
    } else {
      setSelectedIds([...selectedIds, sId]);
    }
  };

  const exportToCSV = () => {
    if (processedData.length === 0) {
      alert('No records available to export.');
      return;
    }

    const headers = ['ID', 'Nominee Name', 'Company', 'Designation', 'Email', 'Phone', 'City', 'Category', 'Track', 'Package', 'Payment Status', 'Status', 'Votes', 'Created At'];
    const rows = processedData.map(r => [
      r.id,
      `"${(r.nominee_name || r.founder_name || '').replace(/"/g, '""')}"`,
      `"${(r.business_name || r.venture_name || '').replace(/"/g, '""')}"`,
      `"${(r.designation || '').replace(/"/g, '""')}"`,
      `"${r.email || ''}"`,
      `"${r.phone || ''}"`,
      `"${r.city || ''}"`,
      `"${(r.category_name || r.category || '').replace(/"/g, '""')}"`,
      `"${r.track || ''}"`,
      `"${r.package || ''}"`,
      `"${r.payment_status || ''}"`,
      `"${r.status || ''}"`,
      r.public_votes || 0,
      `"${r.created_at || ''}"`
    ]);

    const csvContent = 'data:text/csv;charset=utf-8,' + [headers.join(','), ...rows.map(e => e.join(','))].join('\n');
    const encodedUri = encodeURI(csvContent);
    const link = document.createElement('a');
    link.setAttribute('href', encodedUri);
    link.setAttribute('download', `Fempreneur_${activeTab}_${Date.now()}.csv`);
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
  };

  const handleDeleteItem = async (id) => {
    if (!window.confirm('Are you sure you want to delete this record?')) return;
    try {
      const token = getAdminToken();
      const res = await fetch(`${API_PREFIX}/api/admin/nominations/${id}`, {
        method: 'DELETE',
        headers: token ? { 'Authorization': `Bearer ${token}` } : {}
      });
      const result = await res.json();
      if (result.success) {
        alert('Record deleted successfully.');
        fetchData(activeTab);
      } else {
        alert('Notice: ' + (result.message || 'Unable to delete.'));
      }
    } catch (err) {
      alert('Delete operation failed.');
    }
  };

  const handleDeleteWinner = async (id, source = 'legacy') => {
    if (!window.confirm('Are you sure you want to remove this winner?')) return;
    try {
      const token = getAdminToken();
      const res = await fetch(`${API_PREFIX}/api/admin/winners/${id}?source=${encodeURIComponent(source)}`, {
        method: 'DELETE',
        headers: token ? { 'Authorization': `Bearer ${token}` } : {}
      });
      const result = await res.json();
      if (result.success) {
        alert('Winner removed successfully.');
        fetchData('winners');
      } else {
        alert('Notice: ' + (result.message || 'Unable to remove winner.'));
      }
    } catch (err) {
      alert('Delete winner operation failed.');
    }
  };

  const submitWinnerWithToken = async (token) => {
    setWinnerSubmitting(true);
    try {
      const formData = new FormData();
      formData.append('nominee_name', newWinnerForm.nominee_name.trim());
      formData.append('business_name', newWinnerForm.business_name.trim());
      formData.append('category', newWinnerForm.category.trim());
      formData.append('award_year', newWinnerForm.award_year || '2026');
      formData.append('city', newWinnerForm.city.trim());
      formData.append('website_link', newWinnerForm.website_link.trim());
      formData.append('description', newWinnerForm.description.trim());
      if (newWinnerForm.profilePicture) {
        formData.append('profilePicture', newWinnerForm.profilePicture);
      }

      const res = await fetch(`${API_PREFIX}/api/admin/winners`, {
        method: 'POST',
        headers: { 'Authorization': `Bearer ${token}` },
        body: formData
      });
      const result = await res.json();
      if (res.status === 401) {
        localStorage.removeItem('adminToken');
        setInlineLoginError('Session expired. Please sign in to publish.');
        setShowInlineLoginModal(true);
        return;
      }
      if (result.success) {
        const publishedName = newWinnerForm.nominee_name.trim();
        setNewWinnerForm({
          nominee_name: '', business_name: '', category: 'Woman Entrepreneur of the Year', award_year: '2026', website_link: '', city: 'Ahmedabad', description: '', profilePicture: null
        });
        setWinnerPreview(null);
        setWinnerSuccessMsg(`"${publishedName}" published successfully and added to Winners List!`);
        setActiveTab('winners');
        fetchData('winners');
      } else {
        alert(result.message || 'Failed to add winner.');
      }
    } catch (err) {
      console.error('Add winner error:', err);
      alert('Error adding winner. Please verify backend connection.');
    } finally {
      setWinnerSubmitting(false);
    }
  };

  const handleAddWinner = async (e) => {
    e.preventDefault();
    if (!newWinnerForm.nominee_name.trim()) {
      alert('Winner Name is required.');
      return;
    }
    const token = getAdminToken();
    if (!token) {
      setInlineLoginError('');
      setShowInlineLoginModal(true);
      return;
    }
    await submitWinnerWithToken(token);
  };

  const handleInlineLoginSubmit = async (e) => {
    e.preventDefault();
    setInlineLoginError('');
    setInlineLoginSubmitting(true);
    try {
      const res = await fetch(`${API_PREFIX}/api/admin/login`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          email: inlineLoginForm.email.trim(),
          password: inlineLoginForm.password
        })
      });
      const result = await res.json();
      if (result.success && result.token) {
        localStorage.setItem('adminToken', result.token);
        if (result.user) {
          localStorage.setItem('adminUser', JSON.stringify(result.user));
        }
        setShowInlineLoginModal(false);
        setInlineLoginForm({ email: '', password: '' });
        await submitWinnerWithToken(result.token);
      } else {
        setInlineLoginError(result.message || 'Invalid email or password.');
      }
    } catch (err) {
      setInlineLoginError('Unable to reach server. Please try again.');
    } finally {
      setInlineLoginSubmitting(false);
    }
  };

  const handleAddSpeaker = async (e) => {
    e.preventDefault();
    if (!newSpeakerForm.name.trim() || !newSpeakerForm.designation.trim() || !newSpeakerForm.company.trim()) {
      alert('Speaker Name, Designation, and Company/Organization are required.');
      return;
    }
    setSpeakerSubmitting(true);
    try {
      const token = getAdminToken();
      const formData = new FormData();
      formData.append('name', newSpeakerForm.name.trim());
      formData.append('designation', newSpeakerForm.designation.trim());
      formData.append('company', newSpeakerForm.company.trim());
      formData.append('category', newSpeakerForm.category.trim());
      formData.append('description', newSpeakerForm.description.trim());
      formData.append('event_edition', newSpeakerForm.event_edition.trim() || 'Fempreneur 2027');
      formData.append('display_order', String(newSpeakerForm.display_order || 0));
      formData.append('is_active', String(newSpeakerForm.is_active ?? 1));
      if (newSpeakerForm.profilePicture) {
        formData.append('profilePicture', newSpeakerForm.profilePicture);
      }

      const res = await fetch(`${API_PREFIX}/api/admin/speakers`, {
        method: 'POST',
        headers: token ? { 'Authorization': `Bearer ${token}` } : {},
        body: formData
      });
      const result = await res.json();
      if (result.success) {
        setNewSpeakerForm({
          name: '', designation: '', company: '', category: 'Keynote & Jury', description: '', event_edition: 'Fempreneur 2027', display_order: 0, is_active: 1, profilePicture: null
        });
        setSpeakerPreview(null);
        setActiveTab('speakers');
        fetchData('speakers');
        if (window.confirm('Speaker added and synced to the public website! Open the Speakers page on the website now?')) {
          window.open('/speakers', '_blank', 'noopener,noreferrer');
        }
      } else {
        alert(result.message || 'Failed to add speaker.');
      }
    } catch (err) {
      console.error('Add speaker error:', err);
      alert('Error adding speaker. Please verify backend connection.');
    } finally {
      setSpeakerSubmitting(false);
    }
  };

  const handleUpdateSpeaker = async (e) => {
    e.preventDefault();
    if (!editingSpeaker?.id) return;
    setSpeakerSubmitting(true);
    try {
      const token = getAdminToken();
      const formData = new FormData();
      formData.append('name', (editingSpeaker.name || '').trim());
      formData.append('designation', (editingSpeaker.designation || '').trim());
      formData.append('company', (editingSpeaker.company || '').trim());
      formData.append('category', (editingSpeaker.category || '').trim());
      formData.append('description', (editingSpeaker.description || '').trim());
      formData.append('event_edition', (editingSpeaker.event_edition || 'Fempreneur 2027').trim());
      formData.append('display_order', String(editingSpeaker.display_order ?? 0));
      formData.append('is_active', String(editingSpeaker.is_active ?? 1));
      if (editingSpeaker.newProfilePicture) {
        formData.append('profilePicture', editingSpeaker.newProfilePicture);
      }

      const res = await fetch(`${API_PREFIX}/api/admin/speakers/${editingSpeaker.id}`, {
        method: 'PATCH',
        headers: token ? { 'Authorization': `Bearer ${token}` } : {},
        body: formData
      });
      const result = await res.json();
      if (result.success) {
        alert('Speaker updated and synced to the website!');
        setEditingSpeaker(null);
        setEditSpeakerPreview(null);
        fetchData('speakers');
      } else {
        alert(result.message || 'Failed to update speaker.');
      }
    } catch (err) {
      console.error('Update speaker error:', err);
      alert('Error updating speaker.');
    } finally {
      setSpeakerSubmitting(false);
    }
  };

  const handleToggleSpeakerStatus = async (speaker) => {
    const nextStatus = Number(speaker.is_active) === 1 ? 0 : 1;
    try {
      const token = getAdminToken();
      const res = await fetch(`${API_PREFIX}/api/admin/speakers/${speaker.id}/status`, {
        method: 'PATCH',
        headers: {
          'Content-Type': 'application/json',
          ...(token ? { 'Authorization': `Bearer ${token}` } : {})
        },
        body: JSON.stringify({ is_active: nextStatus })
      });
      const result = await res.json();
      if (result.success) {
        setData((prev) => prev.map((item) => (item.id === speaker.id ? { ...item, is_active: nextStatus } : item)));
      } else {
        alert(result.message || 'Unable to update status.');
      }
    } catch (err) {
      alert('Failed to update speaker status.');
    }
  };

  const handleDeleteSpeaker = async (id) => {
    if (!window.confirm('Are you sure you want to delete this speaker? This will also remove them from the public website.')) return;
    try {
      const token = getAdminToken();
      const res = await fetch(`${API_PREFIX}/api/admin/speakers/${id}`, {
        method: 'DELETE',
        headers: token ? { 'Authorization': `Bearer ${token}` } : {}
      });
      const result = await res.json();
      if (result.success) {
        alert('Speaker deleted successfully.');
        fetchData('speakers');
      } else {
        alert('Notice: ' + (result.message || 'Unable to delete speaker.'));
      }
    } catch (err) {
      alert('Delete speaker operation failed.');
    }
  };

  const handleUpdateStatus = async (id, newStatus) => {
    try {
      const token = getAdminToken();
      const res = await fetch(`${API_PREFIX}/api/admin/nominations/${id}/status`, {
        method: 'PATCH',
        headers: {
          'Content-Type': 'application/json',
          ...(token ? { 'Authorization': `Bearer ${token}` } : {})
        },
        body: JSON.stringify({ status: newStatus })
      });
      const result = await res.json();
      if (result.success) {
        setData(prev => prev.map(item => item.id === id ? { ...item, status: newStatus } : item));
        if (selectedRecord && selectedRecord.id === id) {
          setSelectedRecord(prev => ({ ...prev, status: newStatus }));
        }
      } else {
        alert(result.message || 'Status update failed.');
      }
    } catch (err) {
      console.error('Error updating status:', err);
      setData(prev => prev.map(item => item.id === id ? { ...item, status: newStatus } : item));
      if (selectedRecord && selectedRecord.id === id) {
        setSelectedRecord(prev => ({ ...prev, status: newStatus }));
      }
    }
  };

  const handleSaveEdit = async (e) => {
    e.preventDefault();
    if (!editForm.id) return;
    try {
      const token = getAdminToken();
      const formData = new FormData();
      formData.append('nominee_name', editForm.nominee_name || '');
      formData.append('business_name', editForm.business_name || '');
      formData.append('email', editForm.email || '');
      formData.append('phone', editForm.phone || '');
      formData.append('city', editForm.city || '');
      formData.append('description', editForm.description || '');
      if (editForm.profilePictureFile) {
        formData.append('profilePicture', editForm.profilePictureFile);
      }

      const res = await fetch(`${API_PREFIX}/api/admin/nominations/${editForm.id}`, {
        method: 'PATCH',
        headers: token ? { 'Authorization': `Bearer ${token}` } : {},
        body: formData
      });
      const result = await res.json();
      if (result.success) {
        alert('Record updated successfully.');
        setIsEditing(false);
        fetchData(activeTab);
      } else {
        alert(result.message || 'Update failed.');
      }
    } catch (err) {
      console.error('Error updating record:', err);
      alert('Save operation encountered an error.');
    }
  };

  const handleAppIframeLoad = (e) => {
    appIframeLoadCountRef.current += 1;
    let authenticated = false;
    try {
      const iframePath = e?.target?.contentWindow?.location?.pathname || '';
      if (iframePath) {
        authenticated = !iframePath.includes('/admin/login');
      } else {
        authenticated = appIframeLoadCountRef.current >= 2;
      }
    } catch {
      // Cross-origin iframe (dev.fempreneur.club): Load #1 is /admin/login, Load #2 is post-OTP redirect
      authenticated = appIframeLoadCountRef.current >= 2;
    }

    if (authenticated) {
      sessionStorage.setItem('fem_app_authed', '1');
      setIsAppAuthed(true);
      if (location.pathname.startsWith('/admin/login') || location.pathname === '/admin' || location.pathname === '/admin/') {
        navigate('/admin/dashboard', { replace: true });
      }
    }
  };

  // Unauthenticated gate: render ONLY the standalone full-screen OTP login page (no sidebar/header/dashboard DOM)
  if (!isAppAuthed) {
    const loginIframeSrc = location.pathname.startsWith('/admin/login')
      ? `${APP_ADMIN_ORIGIN}/admin/login`
      : `${APP_ADMIN_ORIGIN}/admin/dashboard`;
    return (
      <div className="fem-app-iframe-wrap fem-app-login-fullscreen">
        <iframe
          key={`auth-${appIframeKey}`}
          src={loginIframeSrc}
          onLoad={handleAppIframeLoad}
          title="Fempreneur Administrator Portal Login"
          className="fem-app-iframe"
        />
      </div>
    );
  }

  const isAppLoginFullscreen = false;

  return (
    <div className="fem-admin-wrapper">
      {/* Sidebar with Fempreneur Branding & Greenpreneur Layout */}
      {!isAppLoginFullscreen && (
        <aside className={`fem-admin-sidebar ${adminModule === 'app' ? 'app-mode' : ''} ${!isSidebarOpen ? 'collapsed' : ''} ${mobileMenuOpen ? 'mobile-open' : ''}`}>
          <div className="fem-admin-sidebar-header">
            <div className="fem-admin-brand">
              <span className="fem-admin-brand-text">FEMPRENEUR</span>
            </div>
            <button
              type="button"
              onClick={() => setIsSidebarOpen(!isSidebarOpen)}
              style={{ background: 'transparent', border: 'none', color: '#E9D5FF', cursor: 'pointer' }}
            >
              <Menu size={18} />
            </button>
          </div>

          {/* User Info matching Greenpreneur */}
          {isSidebarOpen && (
            <div className="fem-admin-user-welcome">
              <div className="welcome-lbl">Welcome back,</div>
              <div className="welcome-name">{user.name || 'Trushali'}</div>
            </div>
          )}

          {/* App / Web Platform Switcher */}
          <AppWebSwitcher
            collapsed={!isSidebarOpen}
            currentMode={adminModule}
            onModeChange={handleModuleSwitch}
          />

          {/* Navigation Menu */}
          <div className="fem-admin-sidebar-scroll">
            {adminModule === 'web' ? (
              <>
                <div className="fem-admin-nav-group">MAIN RECORDS</div>
                <ul className="fem-admin-nav-list">
                  {mainNavItems.map(item => {
                    const isPosts = item.id === 'posts';
                    const postsSubItems = [
                      { id: 'all', label: 'All Posts' },
                      { id: 'editor', label: 'Add New' },
                      { id: 'categories', label: 'Categories' },
                      { id: 'tags', label: 'Tags' },
                      { id: 'media', label: 'Media' },
                    ];
                    if (isPosts) {
                      return (
                        <li key={item.id} className="fem-admin-nav-parent">
                          <div
                            className={`fem-admin-nav-item ${activeTab === 'posts' ? 'active' : ''}`}
                            onClick={() => {
                              setActiveTab('posts');
                              setPostsMenuOpen((o) => !o);
                              setMobileMenuOpen(false);
                            }}
                            title={!isSidebarOpen ? item.label : undefined}
                            style={{ justifyContent: 'space-between' }}
                          >
                            <span style={{ display: 'inline-flex', alignItems: 'center', gap: '10px' }}>
                              {item.icon}
                              {isSidebarOpen && <span>{item.label}</span>}
                            </span>
                            {isSidebarOpen && (postsMenuOpen ? <ChevronDown size={15} /> : <ChevronRight size={15} />)}
                          </div>
                          {postsMenuOpen && isSidebarOpen && (
                            <ul className="fem-admin-submenu">
                              {postsSubItems.map((sub) => (
                                <li
                                  key={sub.id}
                                  className={`fem-admin-subitem ${activeTab === 'posts' && postsSection === sub.id ? 'active' : ''}`}
                                  onClick={() => {
                                    setActiveTab('posts');
                                    setPostsSection(sub.id);
                                    setMobileMenuOpen(false);
                                  }}
                                >
                                  <span>{sub.label}</span>
                                </li>
                              ))}
                            </ul>
                          )}
                        </li>
                      );
                    }
                    return (
                      <li
                        key={item.id}
                        className={`fem-admin-nav-item ${activeTab === item.id ? 'active' : ''}`}
                        onClick={() => {
                          setActiveTab(item.id);
                          setMobileMenuOpen(false);
                        }}
                        title={!isSidebarOpen ? item.label : undefined}
                      >
                        {item.icon}
                        {isSidebarOpen && <span>{item.label}</span>}
                      </li>
                    );
                  })}
                </ul>
              </>
            ) : (
              <>
                <div className="fem-admin-nav-group">APP ADMIN</div>
                <ul className="fem-admin-nav-list">
                  {APP_NAV_ITEMS.map((item) => {
                    const hasChildren = Array.isArray(item.children) && item.children.length > 0;
                    const isExpanded = expandedAppMenus.includes(item.id);
                    const isParentActive = hasChildren
                      ? item.children.some((ch) => ch.id === activeAppTab)
                      : activeAppTab === item.id;

                    return (
                      <li key={item.id}>
                        <div
                          className={`fem-admin-nav-item ${hasChildren ? 'has-children' : ''} ${!hasChildren && isParentActive ? 'active' : ''}`}
                          onClick={() => {
                            if (hasChildren) {
                              toggleAppSubmenu(item.id);
                              if (!isSidebarOpen) setIsSidebarOpen(true);
                            } else {
                              setActiveAppTab(item.id);
                              navigate(item.route);
                              setMobileMenuOpen(false);
                            }
                          }}
                          title={!isSidebarOpen ? item.label : undefined}
                        >
                          <span className="fem-admin-nav-item-label">
                            {item.icon}
                            {isSidebarOpen && <span>{item.label}</span>}
                          </span>
                          {hasChildren && isSidebarOpen && (
                            isExpanded ? <ChevronDown size={15} /> : <ChevronRight size={15} />
                          )}
                        </div>

                        {hasChildren && isExpanded && isSidebarOpen && (
                          <ul className="fem-admin-submenu">
                            {item.children.map((child) => (
                              <li
                                key={child.id}
                                className={`fem-admin-subitem ${activeAppTab === child.id ? 'active' : ''}`}
                                onClick={() => {
                                  setActiveAppTab(child.id);
                                  navigate(child.route);
                                  setMobileMenuOpen(false);
                                }}
                              >
                                <span>{child.label}</span>
                              </li>
                            ))}
                          </ul>
                        )}
                      </li>
                    );
                  })}
                </ul>
              </>
            )}
          </div>

          {/* Logout */}
          <button
            type="button"
            onClick={handleLogout}
            className="fem-admin-logout-btn"
          >
            <LogOut size={16} />
            {isSidebarOpen && <span>Logout</span>}
          </button>
        </aside>
      )}

      {/* Main Content Area */}
      <main className="fem-admin-main">
        {/* White Page Header with Breadcrumb: Dashboard > Award Nominations */}
        {!isAppLoginFullscreen && (
          <header className="fem-admin-topbar">
            <div className="fem-admin-breadcrumb">
              <button
                type="button"
                onClick={() => setIsSidebarOpen(!isSidebarOpen)}
                style={{ background: 'transparent', border: 'none', color: '#6B7280', cursor: 'pointer', display: 'flex', alignItems: 'center' }}
              >
                <Menu size={20} />
              </button>
              <button
                type="button"
                onClick={handleGoBack}
                className="fem-btn fem-btn-outline"
                style={{ padding: '5px 10px', fontSize: '0.78rem', display: 'inline-flex', alignItems: 'center', gap: '4px', borderRadius: '8px' }}
                title="Back to previous page"
              >
                <ArrowLeft size={14} />
                <span>Back</span>
              </button>
              <span className="bc-parent">Dashboard</span>
              <span className="bc-sep">›</span>
              <span className="bc-active">
                {adminModule === 'app' ? (findAppItemById(activeAppTab)?.label || 'App Dashboard') : (activeTab === 'nominations' ? 'Award Nominations' : mainNavItems.find(i => i.id === activeTab)?.label || tabTitles[activeTab] || 'Admin Panel')}
              </span>
            </div>

            <div className="fem-admin-topbar-actions">
              {adminModule === 'web' && processedData.length > 0 && activeTab === 'nominations' && (
                <button
                  type="button"
                  onClick={exportToCSV}
                  className="fem-btn fem-btn-gold"
                  style={{ padding: '6px 12px', fontSize: '0.82rem' }}
                >
                  <Download size={15} />
                  <span>Export CSV</span>
                </button>
              )}
              {adminModule === 'app' && (
                <a
                  href={`${APP_ADMIN_ORIGIN}${findAppItemById(activeAppTab)?.extPath || '/admin/dashboard'}`}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="fem-btn fem-btn-outline"
                  style={{ padding: '6px 12px', fontSize: '0.82rem', textDecoration: 'none' }}
                >
                  <span>Open in New Tab</span>
                  <ExternalLink size={14} />
                </a>
              )}
              <button
                type="button"
                onClick={() => adminModule === 'web' ? fetchData(activeTab) : setAppIframeKey((k) => k + 1)}
                className="fem-btn fem-btn-outline"
                style={{ padding: '6px 12px', fontSize: '0.82rem' }}
                title="Refresh Data"
              >
                <RefreshCw size={15} className={isLoading ? 'animate-spin' : ''} />
                <span>Refresh</span>
              </button>
            </div>
          </header>
        )}

        {adminModule === 'app' ? (
          <div style={{ flex: 1, display: 'flex', flexDirection: 'column', minHeight: isAppLoginFullscreen ? '100vh' : 'calc(100vh - 70px)', background: isAppLoginFullscreen ? '#0f071a' : '#F8F9FA' }}>
            {(() => {
              const currentAppItem = findAppItemById(activeAppTab);
              const externalUrl = `${APP_ADMIN_ORIGIN}${currentAppItem.extPath || '/admin/dashboard'}`;
              return (
                <div className={`fem-app-iframe-wrap ${isAppLoginFullscreen ? 'fem-app-login-fullscreen' : ''}`}>
                  <iframe
                    key={`${currentAppItem.id}-${appIframeKey}`}
                    src={externalUrl}
                    onLoad={handleAppIframeLoad}
                    title={`Fempreneur App Admin - ${currentAppItem.label}`}
                    className="fem-app-iframe"
                  />
                </div>
              );
            })()}
          </div>
        ) : (
          <>
            {/* Wide Clean Area */}
            <div style={{ padding: '20px 28px' }}>
              {activeTab !== 'nominations' && (
                <div style={{ marginBottom: '14px' }}>
                  <button
                    type="button"
                    onClick={handleGoBack}
                    className="fem-btn fem-btn-outline"
                    style={{ borderRadius: '999px', padding: '7px 16px', fontSize: '0.82rem', display: 'inline-flex', alignItems: 'center', gap: '6px' }}
                    title="Back to previous page"
                  >
                    <ArrowLeft size={14} />
                    <span>Back</span>
                  </button>
                </div>
              )}
              {activeTab === 'nominations' && (() => {
                const masterCategories = Array.from(
                  new Set(data.map((r) => (r.category_name || r.category || '').trim()).filter(Boolean))
                ).sort();
                const subCategories = Array.from(
                  new Set(data.map((r) => (r.sub_category || r.award_year || r.track || '').trim()).filter(Boolean))
                ).sort();

                const tabRows =
                  nominationSubTab === 'voting'
                    ? [...processedData].sort((a, b) => (Number(b.public_votes) || 0) - (Number(a.public_votes) || 0))
                    : nominationSubTab === 'decisions'
                      ? processedData.filter((r) => ['pending', 'submitted', 'approved', 'winner', 'rejected', ''].includes((r.status || '').toLowerCase()))
                      : processedData;

                const renderStatusDot = (rawStatus) => {
                  const st = (rawStatus || 'submitted').toLowerCase();
                  if (st === 'approved') return { label: 'APPROVED', color: '#059669', dot: '#10B981' };
                  if (st === 'winner') return { label: 'WINNER', color: '#7C3AED', dot: '#8B5CF6' };
                  if (st === 'rejected') return { label: 'REJECTED', color: '#DC2626', dot: '#EF4444' };
                  return { label: 'SUBMITTED', color: '#4B5563', dot: '#6B7280' };
                };

                return (
                  <div style={{ display: 'grid', gap: '16px' }}>
                    {/* 1. Peers-style 5 Sub-Tabs Bar */}
                    <div
                      style={{
                        display: 'flex',
                        alignItems: 'center',
                        gap: '10px',
                        flexWrap: 'wrap',
                        background: '#FFFFFF',
                        padding: '10px 14px',
                        borderRadius: '14px',
                        border: '1px solid #E5E7EB',
                      }}
                    >
                      {[
                        { id: 'nominations', label: 'Award Nominations', icon: <Award size={15} /> },
                        { id: 'categories', label: 'Categories & Packages', icon: <Tag size={15} /> },
                        { id: 'voting', label: 'Voting Management', icon: <BarChart3 size={15} /> },
                        { id: 'decisions', label: 'Final Decisions', icon: <CheckCircle size={15} /> },
                        { id: 'winners', label: 'Winners', icon: <Trophy size={15} /> },
                      ].map((tab) => {
                        const isActive = nominationSubTab === tab.id;
                        return (
                          <button
                            key={tab.id}
                            type="button"
                            onClick={() => {
                              if (tab.id === 'winners') {
                                setActiveTab('winners');
                              } else {
                                setNominationSubTab(tab.id);
                              }
                            }}
                            style={{
                              display: 'inline-flex',
                              alignItems: 'center',
                              gap: '8px',
                              padding: '9px 16px',
                              borderRadius: '10px',
                              border: isActive ? 'none' : '1px solid #E5E7EB',
                              background: isActive ? 'linear-gradient(135deg, #6A1B9A 0%, #9333EA 100%)' : '#FFFFFF',
                              color: isActive ? '#FFFFFF' : '#374151',
                              fontWeight: 600,
                              fontSize: '0.84rem',
                              cursor: 'pointer',
                              boxShadow: isActive ? '0 4px 12px rgba(106, 27, 154, 0.28)' : 'none',
                            }}
                          >
                            {tab.icon}
                            <span>{tab.label}</span>
                          </button>
                        );
                      })}
                    </div>

                    {/* 2. Action & Count Pill Bar */}
                    <div style={{ display: 'flex', alignItems: 'center', gap: '12px', flexWrap: 'wrap' }}>
                      <button
                        type="button"
                        onClick={handleGoBack}
                        className="fem-btn fem-btn-outline"
                        style={{ borderRadius: '999px', padding: '8px 16px', display: 'inline-flex', alignItems: 'center', gap: '6px' }}
                        title="Back to previous page"
                      >
                        <ArrowLeft size={14} />
                        <span>Back</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => fetchData('nominations')}
                        className="fem-btn fem-btn-gold"
                        style={{ borderRadius: '999px', padding: '8px 18px', display: 'inline-flex', alignItems: 'center', gap: '7px' }}
                      >
                        <RefreshCw size={14} />
                        <span>Refresh</span>
                      </button>
                      <span
                        style={{
                          display: 'inline-flex',
                          alignItems: 'center',
                          padding: '7px 16px',
                          borderRadius: '999px',
                          background: '#F5F3FF',
                          border: '1px solid #DDD6FE',
                          color: '#6A1B9A',
                          fontWeight: 700,
                          fontSize: '0.82rem',
                        }}
                      >
                        {tabRows.length} Award Nominations
                      </span>
                    </div>

                    {/* 3. Peers-style 2-Row Filter & Search Card */}
                    {nominationSubTab !== 'categories' && (
                      <div
                        style={{
                          background: '#FFFFFF',
                          borderRadius: '14px',
                          border: '1px solid #E5E7EB',
                          padding: '16px 18px',
                          display: 'grid',
                          gap: '12px',
                        }}
                      >
                        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(240px, 1fr))', gap: '12px' }}>
                          <div style={{ position: 'relative' }}>
                            <Search size={15} style={{ position: 'absolute', left: '12px', top: '50%', transform: 'translateY(-50%)', color: '#9CA3AF' }} />
                            <input
                              type="text"
                              value={searchQuery}
                              onChange={(e) => setSearchQuery(e.target.value)}
                              placeholder="Search nominee, business, email, mobile, or app #..."
                              style={{
                                width: '100%',
                                padding: '9px 12px 9px 36px',
                                borderRadius: '10px',
                                border: '1px solid #E5E7EB',
                                fontSize: '0.85rem',
                                background: '#F9FAFB',
                              }}
                            />
                          </div>
                          <select
                            value={nominationCategoryFilter}
                            onChange={(e) => setNominationCategoryFilter(e.target.value)}
                            style={{ padding: '9px 12px', borderRadius: '10px', border: '1px solid #E5E7EB', fontSize: '0.85rem', background: '#FFFFFF', color: '#374151' }}
                          >
                            <option value="all">All Master Categories</option>
                            {masterCategories.map((c) => (
                              <option key={c} value={c}>{c}</option>
                            ))}
                          </select>
                        </div>

                        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(240px, 1fr))', gap: '12px' }}>
                          <select
                            value={nominationSubCategoryFilter}
                            onChange={(e) => setNominationSubCategoryFilter(e.target.value)}
                            style={{ padding: '9px 12px', borderRadius: '10px', border: '1px solid #E5E7EB', fontSize: '0.85rem', background: '#FFFFFF', color: '#374151' }}
                          >
                            <option value="all">All Sub-Categories</option>
                            {subCategories.map((sc) => (
                              <option key={sc} value={sc}>{sc}</option>
                            ))}
                          </select>
                          <select
                            value={statusFilter}
                            onChange={(e) => setStatusFilter(e.target.value)}
                            style={{ padding: '9px 12px', borderRadius: '10px', border: '1px solid #E5E7EB', fontSize: '0.85rem', background: '#FFFFFF', color: '#374151' }}
                          >
                            <option value="all">All Approval Statuses</option>
                            <option value="pending">Submitted / Pending</option>
                            <option value="approved">Approved</option>
                            <option value="winner">Winner</option>
                            <option value="rejected">Rejected</option>
                          </select>
                        </div>

                        <div style={{ display: 'flex', alignItems: 'center', gap: '10px', flexWrap: 'wrap' }}>
                          <button
                            type="button"
                            onClick={() => {
                              setSearchQuery('');
                              setNominationCategoryFilter('all');
                              setNominationSubCategoryFilter('all');
                              setStatusFilter('all');
                              setNominationAwardType('all');
                              fetchData('nominations');
                            }}
                            className="fem-btn fem-btn-gold"
                            style={{ borderRadius: '999px', padding: '7px 16px', fontSize: '0.82rem', display: 'inline-flex', alignItems: 'center', gap: '6px' }}
                          >
                            <RefreshCw size={13} />
                            <span>Refresh</span>
                          </button>
                          <button
                            type="button"
                            onClick={() => fetchData('nominations')}
                            className="fem-btn fem-btn-outline"
                            style={{ borderRadius: '999px', padding: '7px 16px', fontSize: '0.82rem', display: 'inline-flex', alignItems: 'center', gap: '6px' }}
                          >
                            <Search size={13} />
                            <span>Search</span>
                          </button>
                        </div>

                        <div style={{ display: 'flex', alignItems: 'center', gap: '8px', flexWrap: 'wrap', paddingTop: '4px', borderTop: '1px solid #F3F4F6' }}>
                          <span style={{ display: 'inline-flex', alignItems: 'center', gap: '5px', fontSize: '0.82rem', fontWeight: 600, color: '#6B7280', marginRight: '4px' }}>
                            <Filter size={13} />
                            Award Type:
                          </span>
                          {[
                            { id: 'all', label: 'All Types' },
                            { id: 'honorary', label: 'Honorary (Free)' },
                            { id: 'rated', label: 'Rated (Paid)' },
                          ].map((pill) => {
                            const active = nominationAwardType === pill.id;
                            return (
                              <button
                                key={pill.id}
                                type="button"
                                onClick={() => setNominationAwardType(pill.id)}
                                style={{
                                  padding: '5px 14px',
                                  borderRadius: '999px',
                                  fontSize: '0.78rem',
                                  fontWeight: 600,
                                  cursor: 'pointer',
                                  border: active ? 'none' : '1px solid #E5E7EB',
                                  background: active ? 'linear-gradient(135deg, #6A1B9A 0%, #9333EA 100%)' : '#FFFFFF',
                                  color: active ? '#FFFFFF' : '#4B5563',
                                }}
                              >
                                {pill.label}
                              </button>
                            );
                          })}
                        </div>
                      </div>
                    )}

                    {/* 4. Categories & Packages Summary View */}
                    {nominationSubTab === 'categories' ? (
                      <div className="fem-table-container" style={{ overflowX: 'auto' }}>
                        <div style={{ padding: '16px 20px', borderBottom: '1px solid #E5E7EB' }}>
                          <h3 style={{ margin: 0, fontSize: '1.02rem', fontWeight: 700, color: '#111827' }}>
                            Categories &amp; Packages ({masterCategories.length})
                          </h3>
                          <p style={{ margin: '2px 0 0', fontSize: '0.8rem', color: '#6B7280' }}>
                            Live breakdown of nomination categories and Honorary / Rated packages
                          </p>
                        </div>
                        <table className="fem-clean-table">
                          <thead>
                            <tr>
                              <th>CATEGORY NAME</th>
                              <th>TOTAL NOMINATIONS</th>
                              <th>HONORARY (FREE)</th>
                              <th>RATED (PAID)</th>
                              <th style={{ textAlign: 'right' }}>ACTION</th>
                            </tr>
                          </thead>
                          <tbody>
                            {masterCategories.map((cat) => {
                              const catRows = data.filter((r) => (r.category_name || r.category || '').trim() === cat);
                              const ratedCount = catRows.filter((r) => (r.track || '').toLowerCase() === 'rated').length;
                              const honoraryCount = catRows.length - ratedCount;
                              return (
                                <tr key={cat}>
                                  <td><div className="nominee-title">{cat}</div></td>
                                  <td><strong>{catRows.length}</strong></td>
                                  <td><span className="badge-track-honorary">{honoraryCount}</span></td>
                                  <td><span className="badge-track-rated">{ratedCount}</span></td>
                                  <td style={{ textAlign: 'right' }}>
                                    <button
                                      type="button"
                                      onClick={() => {
                                        setNominationCategoryFilter(cat);
                                        setNominationSubTab('nominations');
                                      }}
                                      className="fem-btn fem-btn-gold"
                                      style={{ padding: '6px 14px', fontSize: '0.78rem', borderRadius: '999px' }}
                                    >
                                      View Nominees
                                    </button>
                                  </td>
                                </tr>
                              );
                            })}
                          </tbody>
                        </table>
                      </div>
                    ) : (
                      /* 5. Peers-style 9-Column Award Nominations Table */
                      <div className="fem-table-container" style={{ overflowX: 'auto' }}>
                        {isLoading ? (
                          <div style={{ padding: '60px 0', textAlign: 'center', color: '#6B7280' }}>
                            <Loader2 className="animate-spin" size={32} style={{ margin: '0 auto 12px', color: '#9C27B0' }} />
                            <p style={{ fontWeight: 600 }}>Loading Nominations...</p>
                          </div>
                        ) : tabRows.length === 0 ? (
                          <div style={{ padding: '60px 0', textAlign: 'center', color: '#6B7280' }}>
                            <Trophy size={36} style={{ margin: '0 auto 12px', color: '#9C27B0' }} />
                            <h3 style={{ fontSize: '1.1rem', fontWeight: 700, color: '#111827', margin: 0 }}>No Records Found</h3>
                            <p style={{ fontSize: '0.85rem', marginTop: '4px' }}>No entries match the current filter or search criteria.</p>
                          </div>
                        ) : (
                          <table className="fem-clean-table">
                            <thead>
                              <tr>
                                <th style={{ width: '40px' }}>
                                  <input
                                    type="checkbox"
                                    checked={selectedIds.length > 0 && selectedIds.length === tabRows.length}
                                    onChange={handleSelectAll}
                                  />
                                </th>
                                <th>APP #</th>
                                <th>NOMINEE</th>
                                <th>BUSINESS</th>
                                <th>CATEGORY</th>
                                <th>AWARD TYPE &amp; PACKAGE</th>
                                <th>PAYMENT &amp; GST</th>
                                <th>STATUS</th>
                                <th style={{ textAlign: 'right' }}>ACTIONS</th>
                              </tr>
                            </thead>
                            <tbody>
                              {tabRows.map((row) => {
                                const isSelected = selectedIds.includes(String(row.id));
                                const isRated = (row.track || '').toLowerCase() === 'rated';
                                const isPaid = (row.payment_status || '').toLowerCase() === 'paid';
                                const isPendingPay = (row.payment_status || '').toLowerCase() === 'pending';
                                const nomineeName = row.nominee_name || row.founder_name || 'Nominee';
                                const appCode = row.app_number || `FEM-${row.award_year || '2026'}-${String(row.id || '').padStart(5, '0')}`;
                                const photoSrc = resolvePhotoUrl(row.profile_picture || row.photo_url);
                                const st = renderStatusDot(row.status);
                                const rawStatus = (row.status || 'submitted').toLowerCase();

                                return (
                                  <tr key={row.id}>
                                    <td>
                                      <input
                                        type="checkbox"
                                        checked={isSelected}
                                        onChange={() => handleToggleRow(row.id)}
                                      />
                                    </td>
                                    <td>
                                      <span style={{ fontWeight: 700, fontSize: '0.8rem', color: '#6A1B9A', whiteSpace: 'nowrap' }}>
                                        {appCode}
                                      </span>
                                    </td>
                                    <td>
                                      <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
                                        {photoSrc ? (
                                          <img
                                            src={photoSrc}
                                            alt={nomineeName}
                                            style={{ width: '38px', height: '38px', borderRadius: '50%', objectFit: 'cover', objectPosition: 'top center', border: '1.5px solid #E5E7EB', flexShrink: 0 }}
                                          />
                                        ) : (
                                          <div style={{ width: '38px', height: '38px', borderRadius: '50%', background: '#F3E8FF', color: '#6A1B9A', display: 'flex', alignItems: 'center', justifyContent: 'center', fontWeight: 700, fontSize: '0.85rem', flexShrink: 0 }}>
                                            {nomineeName.charAt(0).toUpperCase()}
                                          </div>
                                        )}
                                        <div>
                                          <div className="nominee-title" style={{ cursor: 'pointer' }} onClick={() => { markAsRead(`${activeTab}-${row.id}`); setSelectedRecord(row); setIsEditing(false); }}>
                                            {nomineeName}
                                          </div>
                                          <div className="nominee-email">{row.email || '—'}</div>
                                          <div style={{ fontSize: '0.72rem', color: '#6B7280' }}>
                                            {[row.phone || row.mobile, row.city].filter(Boolean).join(' • ') || 'India'}
                                          </div>
                                        </div>
                                      </div>
                                    </td>
                                    <td>
                                      <div className="company-title">{row.business_name || row.venture_name || '—'}</div>
                                    </td>
                                    <td>
                                      <span style={{ display: 'inline-block', padding: '4px 10px', borderRadius: '8px', background: '#EEF2FF', color: '#4338CA', fontSize: '0.74rem', fontWeight: 700 }}>
                                        {row.category_name || row.category || 'Fempreneur Award'}
                                      </span>
                                      <div style={{ fontSize: '0.72rem', color: '#6B7280', marginTop: '3px' }}>
                                        {row.sub_category || row.award_year || '2026 Edition'}
                                      </div>
                                    </td>
                                    <td>
                                      <span
                                        style={{
                                          display: 'inline-block',
                                          padding: '4px 10px',
                                          borderRadius: '999px',
                                          fontSize: '0.74rem',
                                          fontWeight: 700,
                                          background: isRated ? '#FAF5FF' : '#F3F4F6',
                                          color: isRated ? '#7C3AED' : '#374151',
                                          border: isRated ? '1px solid #DDD6FE' : '1px solid #E5E7EB',
                                        }}
                                      >
                                        {isRated ? 'Rated (Paid)' : 'Honorary (Free)'}
                                      </span>
                                      {isRated && (
                                        <div style={{ fontSize: '0.72rem', color: '#6B7280', marginTop: '3px' }}>
                                          {row.package || 'Identity'} (₹{Number(row.package_amount || 2000).toLocaleString()})
                                        </div>
                                      )}
                                    </td>
                                    <td>
                                      {!isRated ? (
                                        <span style={{ fontSize: '0.8rem', fontWeight: 700, color: '#059669' }}>Free</span>
                                      ) : isPaid ? (
                                        <span className="badge-payment-paid">PAID</span>
                                      ) : isPendingPay ? (
                                        <span className="badge-payment-pending">PENDING</span>
                                      ) : (
                                        <span className="badge-payment-na">N/A</span>
                                      )}
                                    </td>
                                    <td>
                                      <span style={{ display: 'inline-flex', alignItems: 'center', gap: '6px', fontSize: '0.75rem', fontWeight: 700, color: st.color, whiteSpace: 'nowrap' }}>
                                        <span style={{ width: '6px', height: '6px', borderRadius: '50%', background: st.dot }} />
                                        {st.label}
                                      </span>
                                    </td>
                                    <td style={{ textAlign: 'right', whiteSpace: 'nowrap' }}>
                                      <div style={{ display: 'inline-flex', gap: '6px', alignItems: 'center', flexWrap: 'nowrap' }}>
                                        <button
                                          type="button"
                                          onClick={() => {
                                            markAsRead(`${activeTab}-${row.id}`);
                                            setSelectedRecord(row);
                                            setIsEditing(false);
                                          }}
                                          className="fem-btn fem-btn-gold"
                                          style={{ padding: '6px 12px', borderRadius: '999px', fontSize: '0.76rem', display: 'inline-flex', alignItems: 'center', gap: '5px', whiteSpace: 'nowrap', flexShrink: 0 }}
                                          title="View Details"
                                        >
                                          <Eye size={14} style={{ flexShrink: 0 }} />
                                          <span>View Details</span>
                                        </button>
                                        {rawStatus !== 'approved' && rawStatus !== 'winner' && (
                                          <button
                                            type="button"
                                            onClick={() => handleUpdateStatus(row.id, 'approved')}
                                            style={{ width: '30px', height: '30px', padding: 0, borderRadius: '50%', border: '1px solid #A7F3D0', background: '#ECFDF5', color: '#059669', cursor: 'pointer', display: 'inline-flex', alignItems: 'center', justifyContent: 'center', flexShrink: 0 }}
                                            title="Approve Nomination"
                                          >
                                            <CheckCircle size={15} />
                                          </button>
                                        )}
                                        {rawStatus !== 'rejected' && (
                                          <button
                                            type="button"
                                            onClick={() => handleUpdateStatus(row.id, 'rejected')}
                                            style={{ width: '30px', height: '30px', padding: 0, borderRadius: '50%', border: '1px solid #FECACA', background: '#FEF2F2', color: '#DC2626', cursor: 'pointer', display: 'inline-flex', alignItems: 'center', justifyContent: 'center', flexShrink: 0 }}
                                            title="Reject Nomination"
                                          >
                                            <XCircle size={15} />
                                          </button>
                                        )}
                                        <button
                                          type="button"
                                          onClick={() => handleDeleteItem(row.id)}
                                          style={{ width: '30px', height: '30px', padding: 0, borderRadius: '50%', border: '1px solid #FECACA', background: '#FFFFFF', color: '#EF4444', cursor: 'pointer', display: 'inline-flex', alignItems: 'center', justifyContent: 'center', flexShrink: 0 }}
                                          title="Delete Nomination"
                                        >
                                          <Trash2 size={15} />
                                        </button>
                                      </div>
                                    </td>
                                  </tr>
                                );
                              })}
                            </tbody>
                          </table>
                        )}
                      </div>
                    )}
                  </div>
                );
              })()}

              {/* Winners List Tab */}
              {activeTab === 'winners' && (
                <div className="fem-table-container">
                  {winnerSuccessMsg && (
                    <div
                      style={{
                        margin: '16px 20px 0',
                        padding: '12px 16px',
                        borderRadius: '10px',
                        background: '#ECFDF5',
                        border: '1px solid #A7F3D0',
                        color: '#065F46',
                        display: 'flex',
                        alignItems: 'center',
                        justifyContent: 'space-between',
                        gap: '12px',
                        fontSize: '0.88rem',
                        fontWeight: 600,
                      }}
                    >
                      <span>{winnerSuccessMsg}</span>
                      <button
                        type="button"
                        onClick={() => setWinnerSuccessMsg('')}
                        style={{ background: 'transparent', border: 'none', color: '#065F46', cursor: 'pointer', fontWeight: 700, fontSize: '1rem', lineHeight: 1 }}
                        aria-label="Dismiss message"
                      >
                        ×
                      </button>
                    </div>
                  )}
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '12px', padding: '16px 20px', borderBottom: '1px solid #E5E7EB' }}>
                    <div>
                      <h3 style={{ margin: 0, fontSize: '1.05rem', fontWeight: 700, color: '#111827' }}>
                        Published Winners ({data.length})
                      </h3>
                      <p style={{ margin: '2px 0 0', fontSize: '0.8rem', color: '#6B7280' }}>
                        Automatically synced with Winners Page &amp; Homepage Hall of Fame
                      </p>
                    </div>
                    <div style={{ display: 'flex', alignItems: 'center', gap: '10px', flexWrap: 'wrap' }}>
                      <input
                        type="text"
                        placeholder="Search winners..."
                        value={searchQuery}
                        onChange={(e) => {
                          setSearchQuery(e.target.value);
                          setWinnersPage(1);
                        }}
                        style={{ padding: '8px 12px', borderRadius: '8px', border: '1px solid #D1D5DB', fontSize: '0.85rem', minWidth: '210px' }}
                      />
                      <select
                        value={winnerYearFilter}
                        onChange={(e) => {
                          setWinnerYearFilter(e.target.value);
                          setWinnersPage(1);
                        }}
                        style={{ padding: '8px 12px', borderRadius: '8px', border: '1px solid #D1D5DB', fontSize: '0.85rem', background: '#FFFFFF' }}
                      >
                        <option value="all">All Years</option>
                        <option value="2026">2026</option>
                        <option value="2025">2025</option>
                        <option value="2024">2024</option>
                        <option value="2023">2023</option>
                        <option value="2022">2022</option>
                      </select>
                      <button
                        type="button"
                        onClick={() => setActiveTab('add-winner')}
                        className="fem-btn fem-btn-gold"
                      >
                        + Add New Winner
                      </button>
                      <a
                        href="/winners"
                        target="_blank"
                        rel="noopener noreferrer"
                        className="fem-btn fem-btn-outline"
                        style={{ textDecoration: 'none', display: 'inline-flex', alignItems: 'center', gap: '6px' }}
                      >
                        <span>View on Website</span>
                        <ExternalLink size={14} />
                      </a>
                    </div>
                  </div>
                  {isLoading ? (
                    <div style={{ padding: '60px 0', textAlign: 'center', color: '#6B7280' }}>
                      <Loader2 className="animate-spin" size={32} style={{ margin: '0 auto 12px', color: '#9C27B0' }} />
                      <p style={{ fontWeight: 600 }}>Loading Winners...</p>
                    </div>
                  ) : (() => {
                    const filteredWinners = data.filter((row) => {
                      if (winnerYearFilter !== 'all' && String(row.award_year || '') !== winnerYearFilter) return false;
                      if (searchQuery.trim()) {
                        const q = searchQuery.toLowerCase().trim();
                        return (
                          (row.name || '').toLowerCase().includes(q) ||
                          (row.company || '').toLowerCase().includes(q) ||
                          (row.category_name || '').toLowerCase().includes(q) ||
                          (row.city || '').toLowerCase().includes(q) ||
                          String(row.award_year || '').toLowerCase().includes(q)
                        );
                      }
                      return true;
                    });

                    if (filteredWinners.length === 0) {
                      return (
                        <div style={{ padding: '60px 0', textAlign: 'center', color: '#6B7280' }}>
                          <Award size={36} style={{ margin: '0 auto 12px', color: '#9C27B0' }} />
                          <h3 style={{ fontSize: '1.1rem', fontWeight: 700, color: '#111827', margin: 0 }}>No Winners Found</h3>
                          <p style={{ fontSize: '0.85rem', marginTop: '4px' }}>Add a winner or adjust your search/year filter.</p>
                        </div>
                      );
                    }

                    const totalWinnerPages = Math.max(1, Math.ceil(filteredWinners.length / WINNERS_PER_PAGE));
                    const safeWinnersPage = Math.min(winnersPage, totalWinnerPages);
                    const paginatedWinners = filteredWinners.slice(
                      (safeWinnersPage - 1) * WINNERS_PER_PAGE,
                      safeWinnersPage * WINNERS_PER_PAGE
                    );

                    return (
                      <>
                        <table className="fem-clean-table">
                          <thead>
                            <tr>
                              <th>PHOTO</th>
                              <th>WINNER NAME</th>
                              <th>COMPANY &amp; CITY</th>
                              <th>CATEGORY</th>
                              <th>YEAR</th>
                              <th>STATUS</th>
                              <th style={{ textAlign: 'right' }}>ACTIONS</th>
                            </tr>
                          </thead>
                          <tbody>
                            {paginatedWinners.map((row) => {
                              const resolvedImg = resolvePhotoUrl(row.photo_url);

                              return (
                                <tr key={`${row.source || 'legacy'}-${row.id}`}>
                                  <td>
                                    {resolvedImg ? (
                                      <img
                                        src={resolvedImg}
                                        alt={row.name}
                                        style={{ width: '44px', height: '44px', objectFit: 'cover', objectPosition: 'top center', borderRadius: '50%', border: '1.5px solid #E5E7EB' }}
                                      />
                                    ) : (
                                      <div style={{ width: '44px', height: '44px', borderRadius: '50%', background: '#F3E8FF', color: '#6A1B9A', display: 'flex', alignItems: 'center', justifyContent: 'center', fontWeight: 700 }}>
                                        {(row.name || 'W').charAt(0).toUpperCase()}
                                      </div>
                                    )}
                                  </td>
                                  <td>
                                    <div className="nominee-title">{row.name}</div>
                                    <div className="nominee-email">{row.source === 'nomination' ? 'Promoted Nomination' : 'Direct Winner'}</div>
                                  </td>
                                  <td>
                                    <div className="company-title">{row.company || '—'}</div>
                                    <div className="company-city">{row.city || 'India'}</div>
                                  </td>
                                  <td>
                                    <span style={{ display: 'inline-block', padding: '4px 10px', borderRadius: '999px', background: '#F3E8FF', color: '#6A1B9A', fontSize: '0.75rem', fontWeight: 700 }}>
                                      {row.category_name || row.track || 'Fempreneur Award'}
                                    </span>
                                  </td>
                                  <td>
                                    <span className="badge-track-honorary">{row.award_year || '2025'}</span>
                                  </td>
                                  <td>
                                    <span
                                      style={{
                                        border: '1px solid #BBF7D0',
                                        borderRadius: '999px',
                                        padding: '4px 12px',
                                        fontSize: '0.75rem',
                                        fontWeight: 700,
                                        display: 'inline-flex',
                                        alignItems: 'center',
                                        gap: '5px',
                                        background: '#ECFDF5',
                                        color: '#059669',
                                      }}
                                    >
                                      <span style={{ width: '6px', height: '6px', borderRadius: '50%', background: '#10B981' }} />
                                      Published
                                    </span>
                                  </td>
                                  <td style={{ textAlign: 'right' }}>
                                    <div style={{ display: 'inline-flex', gap: '8px', alignItems: 'center' }}>
                                      <button
                                        type="button"
                                        onClick={() => setPreviewWinner(row)}
                                        style={{
                                          padding: '6px 12px',
                                          borderRadius: '8px',
                                          fontSize: '0.78rem',
                                          fontWeight: 700,
                                          border: '1px solid #C4B5FD',
                                          background: '#F5F3FF',
                                          color: '#6D28D9',
                                          cursor: 'pointer',
                                          display: 'inline-flex',
                                          alignItems: 'center',
                                          gap: '5px',
                                        }}
                                        title="View Winner Details"
                                      >
                                        <Eye size={13} />
                                        <span>Details</span>
                                      </button>
                                      <button
                                        type="button"
                                        onClick={() => handleDeleteWinner(row.id, row.source || 'legacy')}
                                        className="fem-btn fem-btn-danger"
                                        style={{ padding: '6px 8px', borderRadius: '8px', background: '#EF4444' }}
                                        title="Delete Winner"
                                      >
                                        <Trash2 size={14} />
                                      </button>
                                    </div>
                                  </td>
                                </tr>
                              );
                            })}
                          </tbody>
                        </table>
                        {filteredWinners.length > WINNERS_PER_PAGE && (
                          <div
                            style={{
                              display: 'flex',
                              alignItems: 'center',
                              justifyContent: 'space-between',
                              flexWrap: 'wrap',
                              gap: '12px',
                              padding: '14px 20px',
                              borderTop: '1px solid #E5E7EB',
                              background: '#FFFFFF',
                            }}
                          >
                            <span style={{ fontSize: '0.82rem', color: '#6B7280', fontWeight: 500 }}>
                              Showing {(safeWinnersPage - 1) * WINNERS_PER_PAGE + 1}–{Math.min(safeWinnersPage * WINNERS_PER_PAGE, filteredWinners.length)} of {filteredWinners.length} winners
                            </span>
                            <div style={{ display: 'inline-flex', alignItems: 'center', gap: '6px', flexWrap: 'wrap' }}>
                              <button
                                type="button"
                                disabled={safeWinnersPage <= 1}
                                onClick={() => setWinnersPage((p) => Math.max(1, p - 1))}
                                className="fem-btn fem-btn-outline"
                                style={{ padding: '6px 12px', fontSize: '0.8rem', opacity: safeWinnersPage <= 1 ? 0.5 : 1 }}
                              >
                                Previous
                              </button>
                              <span style={{ fontSize: '0.82rem', fontWeight: 600, color: '#374151', padding: '0 8px' }}>
                                Page {safeWinnersPage} of {totalWinnerPages}
                              </span>
                              <button
                                type="button"
                                disabled={safeWinnersPage >= totalWinnerPages}
                                onClick={() => setWinnersPage((p) => Math.min(totalWinnerPages, p + 1))}
                                className="fem-btn fem-btn-outline"
                                style={{ padding: '6px 12px', fontSize: '0.8rem', opacity: safeWinnersPage >= totalWinnerPages ? 0.5 : 1 }}
                              >
                                Next
                              </button>
                            </div>
                          </div>
                        )}
                      </>
                    );
                  })()}
                </div>
              )}

              {/* Add New Winner Form */}
              {activeTab === 'add-winner' && (
                <div style={{ background: '#FFFFFF', padding: '28px 32px', borderRadius: '12px', border: '1px solid #E5E7EB', maxWidth: '760px' }}>
                  <h3 style={{ margin: '0 0 6px', color: '#111827', fontWeight: 700 }}>Add New Award Winner</h3>
                  <p style={{ margin: '0 0 22px', color: '#6B7280', fontSize: '0.88rem' }}>
                    Uploaded photos automatically have their background removed and styled into the Fempreneur template, then appear on the Winners Page and Hall of Fame.
                  </p>
                  <form onSubmit={handleAddWinner} style={{ display: 'grid', gap: '16px' }}>
                    <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '16px' }}>
                      <div>
                        <label style={{ display: 'block', fontSize: '0.82rem', fontWeight: 600, marginBottom: '6px', color: '#374151' }}>Winner Name *</label>
                        <input
                          type="text"
                          required
                          value={newWinnerForm.nominee_name}
                          onChange={(e) => setNewWinnerForm({ ...newWinnerForm, nominee_name: e.target.value })}
                          placeholder="e.g. Priya Sharma"
                          style={{ width: '100%', padding: '10px 12px', borderRadius: '8px', border: '1px solid #D1D5DB' }}
                        />
                      </div>
                      <div>
                        <label style={{ display: 'block', fontSize: '0.82rem', fontWeight: 600, marginBottom: '6px', color: '#374151' }}>Company / Venture Name</label>
                        <input
                          type="text"
                          value={newWinnerForm.business_name}
                          onChange={(e) => setNewWinnerForm({ ...newWinnerForm, business_name: e.target.value })}
                          placeholder="e.g. Aarya Innovations"
                          style={{ width: '100%', padding: '10px 12px', borderRadius: '8px', border: '1px solid #D1D5DB' }}
                        />
                      </div>
                    </div>
                    <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr 1fr', gap: '16px' }}>
                      <div>
                        <label style={{ display: 'block', fontSize: '0.82rem', fontWeight: 600, marginBottom: '6px', color: '#374151' }}>Award Category / Title</label>
                        <input
                          type="text"
                          value={newWinnerForm.category}
                          onChange={(e) => setNewWinnerForm({ ...newWinnerForm, category: e.target.value })}
                          placeholder="e.g. Woman Entrepreneur of the Year"
                          style={{ width: '100%', padding: '10px 12px', borderRadius: '8px', border: '1px solid #D1D5DB' }}
                        />
                      </div>
                      <div>
                        <label style={{ display: 'block', fontSize: '0.82rem', fontWeight: 600, marginBottom: '6px', color: '#374151' }}>Award Year</label>
                        <select
                          value={newWinnerForm.award_year}
                          onChange={(e) => setNewWinnerForm({ ...newWinnerForm, award_year: e.target.value })}
                          style={{ width: '100%', padding: '10px 12px', borderRadius: '8px', border: '1px solid #D1D5DB', background: '#FFFFFF' }}
                        >
                          <option value="2027">2027</option>
                          <option value="2026">2026</option>
                          <option value="2025">2025</option>
                          <option value="2024">2024</option>
                          <option value="2023">2023</option>
                          <option value="2022">2022</option>
                        </select>
                      </div>
                      <div>
                        <label style={{ display: 'block', fontSize: '0.82rem', fontWeight: 600, marginBottom: '6px', color: '#374151' }}>City</label>
                        <input
                          type="text"
                          value={newWinnerForm.city}
                          onChange={(e) => setNewWinnerForm({ ...newWinnerForm, city: e.target.value })}
                          placeholder="e.g. Ahmedabad"
                          style={{ width: '100%', padding: '10px 12px', borderRadius: '8px', border: '1px solid #D1D5DB' }}
                        />
                      </div>
                    </div>
                    <div>
                      <label style={{ display: 'block', fontSize: '0.82rem', fontWeight: 600, marginBottom: '6px', color: '#374151' }}>Website / Story URL</label>
                      <input
                        type="url"
                        value={newWinnerForm.website_link}
                        onChange={(e) => setNewWinnerForm({ ...newWinnerForm, website_link: e.target.value })}
                        placeholder="https://vyapaarjagat.com"
                        style={{ width: '100%', padding: '10px 12px', borderRadius: '8px', border: '1px solid #D1D5DB' }}
                      />
                    </div>
                    <div>
                      <label style={{ display: 'block', fontSize: '0.82rem', fontWeight: 600, marginBottom: '6px', color: '#374151' }}>Impact / Award Highlight</label>
                      <textarea
                        rows={3}
                        value={newWinnerForm.description}
                        onChange={(e) => setNewWinnerForm({ ...newWinnerForm, description: e.target.value })}
                        placeholder="Brief achievement or impact summary..."
                        style={{ width: '100%', padding: '10px 12px', borderRadius: '8px', border: '1px solid #D1D5DB' }}
                      />
                    </div>
                    <div>
                      <label style={{ display: 'block', fontSize: '0.82rem', fontWeight: 600, marginBottom: '6px', color: '#374151' }}>Winner Photo (Auto Background Removal)</label>
                      <input
                        type="file"
                        accept="image/*"
                        onChange={(e) => {
                          const file = e.target.files?.[0] || null;
                          setNewWinnerForm({ ...newWinnerForm, profilePicture: file });
                          setWinnerPreview(file ? URL.createObjectURL(file) : null);
                        }}
                      />
                      {winnerPreview && (
                        <div style={{ marginTop: '10px' }}>
                          <img src={winnerPreview} alt="Winner preview" style={{ width: '96px', height: '112px', objectFit: 'cover', borderRadius: '10px', border: '1px solid #D1D5DB' }} />
                        </div>
                      )}
                    </div>
                    <div style={{ display: 'flex', gap: '12px', marginTop: '6px' }}>
                      <button
                        type="submit"
                        disabled={winnerSubmitting}
                        className="fem-btn fem-btn-gold"
                        style={{ minWidth: '160px' }}
                      >
                        {winnerSubmitting ? 'Processing & Saving...' : 'Publish Winner'}
                      </button>
                      <button
                        type="button"
                        onClick={() => setActiveTab('winners')}
                        className="fem-btn fem-btn-outline"
                      >
                        Cancel
                      </button>
                    </div>
                  </form>
                </div>
              )}

              {/* Manage Speakers Tab */}
              {(activeTab === 'speakers' || activeTab === 'jury') && (
                <div className="fem-table-container">
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '12px', padding: '16px 20px', borderBottom: '1px solid #E5E7EB' }}>
                    <div>
                      <h3 style={{ margin: 0, fontSize: '1.05rem', fontWeight: 700, color: '#111827' }}>
                        Manage Speakers ({data.length})
                      </h3>
                      <p style={{ margin: '2px 0 0', fontSize: '0.8rem', color: '#6B7280' }}>
                        Active speakers appear automatically on the public Speakers &amp; Jury page
                      </p>
                    </div>
                    <div style={{ display: 'flex', alignItems: 'center', gap: '10px', flexWrap: 'wrap' }}>
                      <input
                        type="text"
                        placeholder="Search speakers..."
                        value={searchQuery}
                        onChange={(e) => {
                          setSearchQuery(e.target.value);
                          setSpeakersPage(1);
                        }}
                        style={{ padding: '8px 12px', borderRadius: '8px', border: '1px solid #D1D5DB', fontSize: '0.85rem', minWidth: '210px' }}
                      />
                      <select
                        value={speakerStatusFilter}
                        onChange={(e) => {
                          setSpeakerStatusFilter(e.target.value);
                          setSpeakersPage(1);
                        }}
                        style={{ padding: '8px 12px', borderRadius: '8px', border: '1px solid #D1D5DB', fontSize: '0.85rem', background: '#FFFFFF' }}
                      >
                        <option value="all">All Status</option>
                        <option value="active">Active Only</option>
                        <option value="inactive">Inactive Only</option>
                      </select>
                      <button
                        type="button"
                        onClick={() => setActiveTab('add-speaker')}
                        className="fem-btn fem-btn-gold"
                      >
                        + Add New Speaker
                      </button>
                      <a
                        href="/speakers"
                        target="_blank"
                        rel="noopener noreferrer"
                        className="fem-btn fem-btn-outline"
                        style={{ textDecoration: 'none', display: 'inline-flex', alignItems: 'center', gap: '6px' }}
                      >
                        <span>View on Website</span>
                        <ExternalLink size={14} />
                      </a>
                    </div>
                  </div>

                  {isLoading ? (
                    <div style={{ padding: '60px 0', textAlign: 'center', color: '#6B7280' }}>
                      <Loader2 className="animate-spin" size={32} style={{ margin: '0 auto 12px', color: '#9C27B0' }} />
                      <p style={{ fontWeight: 600 }}>Loading Speakers...</p>
                    </div>
                  ) : (() => {
                    const filteredSpeakers = data.filter((sp) => {
                      if (speakerStatusFilter === 'active' && Number(sp.is_active) !== 1) return false;
                      if (speakerStatusFilter === 'inactive' && Number(sp.is_active) === 1) return false;
                      if (searchQuery.trim()) {
                        const q = searchQuery.toLowerCase().trim();
                        return (
                          (sp.name || '').toLowerCase().includes(q) ||
                          (sp.designation || '').toLowerCase().includes(q) ||
                          (sp.company || '').toLowerCase().includes(q) ||
                          (sp.category || '').toLowerCase().includes(q) ||
                          (sp.event_edition || '').toLowerCase().includes(q)
                        );
                      }
                      return true;
                    });

                    if (filteredSpeakers.length === 0) {
                      return (
                        <div style={{ padding: '60px 0', textAlign: 'center', color: '#6B7280' }}>
                          <Mic size={36} style={{ margin: '0 auto 12px', color: '#9C27B0' }} />
                          <h3 style={{ fontSize: '1.1rem', fontWeight: 700, color: '#111827', margin: 0 }}>No Speakers Found</h3>
                          <p style={{ fontSize: '0.85rem', marginTop: '4px' }}>Add a new speaker or adjust your search/status filter.</p>
                        </div>
                      );
                    }

                    const totalSpeakerPages = Math.max(1, Math.ceil(filteredSpeakers.length / SPEAKERS_PER_PAGE));
                    const safeSpeakersPage = Math.min(speakersPage, totalSpeakerPages);
                    const paginatedSpeakers = filteredSpeakers.slice(
                      (safeSpeakersPage - 1) * SPEAKERS_PER_PAGE,
                      safeSpeakersPage * SPEAKERS_PER_PAGE
                    );

                    return (
                      <>
                        <table className="fem-clean-table">
                          <thead>
                            <tr>
                              <th>SPEAKER PHOTO</th>
                              <th>SPEAKER NAME</th>
                              <th>DESIGNATION</th>
                              <th>COMPANY / ORGANIZATION</th>
                              <th>CATEGORY</th>
                              <th>STATUS</th>
                              <th style={{ textAlign: 'right' }}>ACTIONS</th>
                            </tr>
                          </thead>
                          <tbody>
                            {paginatedSpeakers.map((sp) => {
                              const isActive = Number(sp.is_active) === 1;
                              const resolvedImg = resolvePhotoUrl(sp.photo_url);

                              return (
                                <tr key={sp.id}>
                                  <td>
                                    {resolvedImg ? (
                                      <img
                                        src={resolvedImg}
                                        alt={sp.name}
                                        style={{ width: '44px', height: '44px', objectFit: 'cover', objectPosition: 'top center', borderRadius: '50%', border: '1.5px solid #E5E7EB' }}
                                      />
                                    ) : (
                                      <div style={{ width: '44px', height: '44px', borderRadius: '50%', background: '#F3E8FF', color: '#6A1B9A', display: 'flex', alignItems: 'center', justifyContent: 'center', fontWeight: 700 }}>
                                        {(sp.name || 'S').charAt(0).toUpperCase()}
                                      </div>
                                    )}
                                  </td>
                                  <td>
                                    <div className="nominee-title">{sp.name}</div>
                                  </td>
                                  <td>
                                    <div className="company-title" style={{ maxWidth: '240px' }}>{sp.designation || '—'}</div>
                                  </td>
                                  <td>
                                    <div className="company-city">{sp.company || '—'}</div>
                                  </td>
                                  <td>
                                    <span style={{ display: 'inline-block', padding: '4px 10px', borderRadius: '999px', background: '#F3E8FF', color: '#6A1B9A', fontSize: '0.75rem', fontWeight: 700 }}>
                                      {sp.category || 'Keynote Speaker'}
                                    </span>
                                  </td>
                                  <td>
                                    <button
                                      type="button"
                                      onClick={() => handleToggleSpeakerStatus(sp)}
                                      style={{
                                        border: '1px solid',
                                        borderColor: isActive ? '#BBF7D0' : '#E5E7EB',
                                        borderRadius: '999px',
                                        padding: '4px 12px',
                                        fontSize: '0.75rem',
                                        fontWeight: 700,
                                        cursor: 'pointer',
                                        display: 'inline-flex',
                                        alignItems: 'center',
                                        gap: '5px',
                                        background: isActive ? '#ECFDF5' : '#F3F4F6',
                                        color: isActive ? '#059669' : '#6B7280',
                                      }}
                                      title="Click to toggle Active / Inactive"
                                    >
                                      <span style={{ width: '6px', height: '6px', borderRadius: '50%', background: isActive ? '#10B981' : '#9CA3AF' }} />
                                      {isActive ? 'Active' : 'Inactive'}
                                    </button>
                                  </td>
                                  <td style={{ textAlign: 'right' }}>
                                    <div style={{ display: 'inline-flex', gap: '8px', alignItems: 'center' }}>
                                      <button
                                        type="button"
                                        onClick={() => {
                                          setEditingSpeaker({ ...sp, newProfilePicture: null });
                                          setEditSpeakerPreview(null);
                                        }}
                                        className="fem-btn fem-btn-outline"
                                        style={{ padding: '6px 12px', borderRadius: '8px', fontSize: '0.78rem', display: 'inline-flex', alignItems: 'center', gap: '5px' }}
                                        title="Edit Speaker"
                                      >
                                        <Edit size={13} />
                                        <span>Edit</span>
                                      </button>
                                      <button
                                        type="button"
                                        onClick={() => setPreviewSpeaker(sp)}
                                        style={{
                                          padding: '6px 12px',
                                          borderRadius: '8px',
                                          fontSize: '0.78rem',
                                          fontWeight: 700,
                                          border: '1px solid #C4B5FD',
                                          background: '#F5F3FF',
                                          color: '#6D28D9',
                                          cursor: 'pointer',
                                          display: 'inline-flex',
                                          alignItems: 'center',
                                          gap: '5px',
                                        }}
                                        title="View Speaker Details"
                                      >
                                        <Eye size={13} />
                                        <span>Details</span>
                                      </button>
                                      <button
                                        type="button"
                                        onClick={() => handleDeleteSpeaker(sp.id)}
                                        className="fem-btn fem-btn-danger"
                                        style={{ padding: '6px 8px', borderRadius: '8px', background: '#EF4444' }}
                                        title="Delete Speaker"
                                      >
                                        <Trash2 size={14} />
                                      </button>
                                    </div>
                                  </td>
                                </tr>
                              );
                            })}
                          </tbody>
                        </table>
                        {filteredSpeakers.length > SPEAKERS_PER_PAGE && (
                          <div
                            style={{
                              display: 'flex',
                              alignItems: 'center',
                              justifyContent: 'space-between',
                              flexWrap: 'wrap',
                              gap: '12px',
                              padding: '14px 20px',
                              borderTop: '1px solid #E5E7EB',
                              background: '#FFFFFF',
                            }}
                          >
                            <span style={{ fontSize: '0.82rem', color: '#6B7280', fontWeight: 500 }}>
                              Showing {(safeSpeakersPage - 1) * SPEAKERS_PER_PAGE + 1}–{Math.min(safeSpeakersPage * SPEAKERS_PER_PAGE, filteredSpeakers.length)} of {filteredSpeakers.length} speakers
                            </span>
                            <div style={{ display: 'inline-flex', alignItems: 'center', gap: '6px' }}>
                              <button
                                type="button"
                                disabled={safeSpeakersPage <= 1}
                                onClick={() => setSpeakersPage((p) => Math.max(1, p - 1))}
                                className="fem-btn fem-btn-outline"
                                style={{ padding: '6px 12px', fontSize: '0.8rem', opacity: safeSpeakersPage <= 1 ? 0.5 : 1 }}
                              >
                                Previous
                              </button>
                              {Array.from({ length: totalSpeakerPages }, (_, i) => i + 1).map((pageNum) => (
                                <button
                                  key={pageNum}
                                  type="button"
                                  onClick={() => setSpeakersPage(pageNum)}
                                  className={pageNum === safeSpeakersPage ? 'fem-btn fem-btn-gold' : 'fem-btn fem-btn-outline'}
                                  style={{ padding: '6px 11px', fontSize: '0.8rem', minWidth: '34px' }}
                                >
                                  {pageNum}
                                </button>
                              ))}
                              <button
                                type="button"
                                disabled={safeSpeakersPage >= totalSpeakerPages}
                                onClick={() => setSpeakersPage((p) => Math.min(totalSpeakerPages, p + 1))}
                                className="fem-btn fem-btn-outline"
                                style={{ padding: '6px 12px', fontSize: '0.8rem', opacity: safeSpeakersPage >= totalSpeakerPages ? 0.5 : 1 }}
                              >
                                Next
                              </button>
                            </div>
                          </div>
                        )}
                      </>
                    );
                  })()}
                </div>
              )}

              {/* Add New Speaker Form */}
              {(activeTab === 'add-speaker' || activeTab === 'add-jury') && (
                <div style={{ background: '#FFFFFF', padding: '28px 32px', borderRadius: '12px', border: '1px solid #E5E7EB', maxWidth: '780px' }}>
                  <h3 style={{ margin: '0 0 6px', color: '#111827', fontWeight: 700 }}>Add New Speaker</h3>
                  <p style={{ margin: '0 0 22px', color: '#6B7280', fontSize: '0.88rem' }}>
                    Add a keynote speaker or jury panelist. Active speakers automatically sync to the public Speakers page.
                  </p>
                  <form onSubmit={handleAddSpeaker} style={{ display: 'grid', gap: '16px' }}>
                    <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '16px' }}>
                      <div>
                        <label style={{ display: 'block', fontSize: '0.82rem', fontWeight: 600, marginBottom: '6px', color: '#374151' }}>Speaker Name *</label>
                        <input
                          type="text"
                          required
                          value={newSpeakerForm.name}
                          onChange={(e) => setNewSpeakerForm({ ...newSpeakerForm, name: e.target.value })}
                          placeholder="e.g. Dr. Meera Nambiar"
                          style={{ width: '100%', padding: '10px 12px', borderRadius: '8px', border: '1px solid #D1D5DB' }}
                        />
                      </div>
                      <div>
                        <label style={{ display: 'block', fontSize: '0.82rem', fontWeight: 600, marginBottom: '6px', color: '#374151' }}>Designation *</label>
                        <input
                          type="text"
                          required
                          value={newSpeakerForm.designation}
                          onChange={(e) => setNewSpeakerForm({ ...newSpeakerForm, designation: e.target.value })}
                          placeholder="e.g. Founder & MD"
                          style={{ width: '100%', padding: '10px 12px', borderRadius: '8px', border: '1px solid #D1D5DB' }}
                        />
                      </div>
                    </div>
                    <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '16px' }}>
                      <div>
                        <label style={{ display: 'block', fontSize: '0.82rem', fontWeight: 600, marginBottom: '6px', color: '#374151' }}>Company / Organization *</label>
                        <input
                          type="text"
                          required
                          value={newSpeakerForm.company}
                          onChange={(e) => setNewSpeakerForm({ ...newSpeakerForm, company: e.target.value })}
                          placeholder="e.g. Ankur Capital"
                          style={{ width: '100%', padding: '10px 12px', borderRadius: '8px', border: '1px solid #D1D5DB' }}
                        />
                      </div>
                      <div>
                        <label style={{ display: 'block', fontSize: '0.82rem', fontWeight: 600, marginBottom: '6px', color: '#374151' }}>Category / Domain</label>
                        <input
                          type="text"
                          value={newSpeakerForm.category}
                          onChange={(e) => setNewSpeakerForm({ ...newSpeakerForm, category: e.target.value })}
                          placeholder="e.g. Venture Capital & Growth"
                          style={{ width: '100%', padding: '10px 12px', borderRadius: '8px', border: '1px solid #D1D5DB' }}
                        />
                      </div>
                    </div>
                    <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr 1fr', gap: '16px' }}>
                      <div>
                        <label style={{ display: 'block', fontSize: '0.82rem', fontWeight: 600, marginBottom: '6px', color: '#374151' }}>Event / Edition</label>
                        <input
                          type="text"
                          value={newSpeakerForm.event_edition}
                          onChange={(e) => setNewSpeakerForm({ ...newSpeakerForm, event_edition: e.target.value })}
                          placeholder="e.g. Fempreneur 2027"
                          style={{ width: '100%', padding: '10px 12px', borderRadius: '8px', border: '1px solid #D1D5DB' }}
                        />
                      </div>
                      <div>
                        <label style={{ display: 'block', fontSize: '0.82rem', fontWeight: 600, marginBottom: '6px', color: '#374151' }}>Display Order</label>
                        <input
                          type="number"
                          min="0"
                          value={newSpeakerForm.display_order}
                          onChange={(e) => setNewSpeakerForm({ ...newSpeakerForm, display_order: Number(e.target.value) })}
                          style={{ width: '100%', padding: '10px 12px', borderRadius: '8px', border: '1px solid #D1D5DB' }}
                        />
                      </div>
                      <div>
                        <label style={{ display: 'block', fontSize: '0.82rem', fontWeight: 600, marginBottom: '6px', color: '#374151' }}>Visibility Status</label>
                        <select
                          value={newSpeakerForm.is_active}
                          onChange={(e) => setNewSpeakerForm({ ...newSpeakerForm, is_active: Number(e.target.value) })}
                          style={{ width: '100%', padding: '10px 12px', borderRadius: '8px', border: '1px solid #D1D5DB', background: '#FFFFFF' }}
                        >
                          <option value={1}>Active (Visible on Website)</option>
                          <option value={0}>Inactive (Hidden)</option>
                        </select>
                      </div>
                    </div>
                    <div>
                      <label style={{ display: 'block', fontSize: '0.82rem', fontWeight: 600, marginBottom: '6px', color: '#374151' }}>Speaker Description / Bio</label>
                      <textarea
                        rows={3}
                        value={newSpeakerForm.description}
                        onChange={(e) => setNewSpeakerForm({ ...newSpeakerForm, description: e.target.value })}
                        placeholder="Short speaker bio, achievements, or keynote topic..."
                        style={{ width: '100%', padding: '10px 12px', borderRadius: '8px', border: '1px solid #D1D5DB' }}
                      />
                    </div>
                    <div>
                      <label style={{ display: 'block', fontSize: '0.82rem', fontWeight: 600, marginBottom: '6px', color: '#374151' }}>Profile Image Upload</label>
                      <input
                        type="file"
                        accept="image/*"
                        onChange={(e) => {
                          const file = e.target.files?.[0] || null;
                          setNewSpeakerForm({ ...newSpeakerForm, profilePicture: file });
                          setSpeakerPreview(file ? URL.createObjectURL(file) : null);
                        }}
                      />
                      {speakerPreview && (
                        <div style={{ marginTop: '10px' }}>
                          <img src={speakerPreview} alt="Speaker preview" style={{ width: '96px', height: '112px', objectFit: 'cover', objectPosition: 'top center', borderRadius: '10px', border: '1px solid #D1D5DB' }} />
                        </div>
                      )}
                    </div>
                    <div style={{ display: 'flex', gap: '12px', marginTop: '6px' }}>
                      <button
                        type="submit"
                        disabled={speakerSubmitting}
                        className="fem-btn fem-btn-gold"
                        style={{ minWidth: '160px' }}
                      >
                        {speakerSubmitting ? 'Saving Speaker...' : 'Publish Speaker'}
                      </button>
                      <button
                        type="button"
                        onClick={() => setActiveTab('speakers')}
                        className="fem-btn fem-btn-outline"
                      >
                        Cancel
                      </button>
                    </div>
                  </form>
                </div>
              )}

              {/* Posts Management System */}
              {activeTab === 'posts' && (
                <PostsManager
                  apiPrefix={API_PREFIX}
                  getToken={getAdminToken}
                  resolvePhotoUrl={resolvePhotoUrl}
                  initialSection={postsSection}
                  onSectionChange={setPostsSection}
                  onBack={handleGoBack}
                />
              )}

              {/* Simple Tab Switcher notification if other tabs clicked */}
              {!['nominations', 'winners', 'add-winner', 'speakers', 'add-speaker', 'jury', 'add-jury', 'posts'].includes(activeTab) && (
                <div style={{ background: '#FFFFFF', padding: '40px', borderRadius: '12px', border: '1px solid #E5E7EB', textAlign: 'center' }}>
                  <h3 style={{ margin: 0, color: '#111827', fontWeight: 700 }}>
                    {mainNavItems.find(i => i.id === activeTab)?.label || tabTitles[activeTab] || 'Module Active'}
                  </h3>
                  <p style={{ color: '#6B7280', fontSize: '0.9rem', marginTop: '8px' }}>
                    Total records loaded: {data.length}
                  </p>
                  <div style={{ display: 'flex', justifyContent: 'center', gap: '12px', flexWrap: 'wrap', marginTop: '16px' }}>
                    {activeTab === 'gallery-sponsors' && (
                      <button
                        type="button"
                        onClick={() => setActiveTab('add-gallery-sponsor')}
                        className="fem-btn fem-btn-gold"
                      >
                        + Add Sponsor
                      </button>
                    )}
                    {activeTab === 'partners' && (
                      <button
                        type="button"
                        onClick={() => setActiveTab('add-partner')}
                        className="fem-btn fem-btn-gold"
                      >
                        + Add Partner
                      </button>
                    )}
                    <button
                      type="button"
                      onClick={() => setActiveTab('nominations')}
                      className={activeTab === 'gallery-sponsors' || activeTab === 'partners' ? 'fem-btn fem-btn-outline' : 'fem-btn fem-btn-gold'}
                    >
                      Return to Award Nominations
                    </button>
                  </div>
                </div>
              )}
            </div>
          </>
        )}
      </main>

      {/* Inline Web Admin Sign-In Modal (preserves filled form and publishes immediately after login) */}
      {showInlineLoginModal && (
        <div className="fem-modal-backdrop" onClick={() => setShowInlineLoginModal(false)}>
          <div className="fem-modal-box record-details-modal" style={{ maxWidth: '420px' }} onClick={(e) => e.stopPropagation()}>
            <div className="record-details-header">
              <h3 className="record-details-title">Sign In to Publish Winner</h3>
              <button type="button" onClick={() => setShowInlineLoginModal(false)} className="record-details-close-btn" aria-label="Close">
                <X size={18} />
              </button>
            </div>
            <form onSubmit={handleInlineLoginSubmit} style={{ padding: '20px', display: 'grid', gap: '14px' }}>
              <p style={{ margin: 0, fontSize: '0.84rem', color: '#4B5563' }}>
                Enter your Web Admin email and password once to publish this winner.
              </p>
              {inlineLoginError && (
                <div style={{ padding: '10px 12px', borderRadius: '8px', background: '#FEF2F2', border: '1px solid #FECACA', color: '#991B1B', fontSize: '0.82rem', fontWeight: 600 }}>
                  {inlineLoginError}
                </div>
              )}
              <div>
                <label style={{ display: 'block', fontSize: '0.8rem', fontWeight: 600, marginBottom: '5px', color: '#374151' }}>Admin Email *</label>
                <input
                  type="email"
                  required
                  value={inlineLoginForm.email}
                  onChange={(e) => setInlineLoginForm({ ...inlineLoginForm, email: e.target.value })}
                  placeholder="admin@fempreneur.club"
                  style={{ width: '100%', padding: '9px 12px', borderRadius: '8px', border: '1px solid #D1D5DB' }}
                />
              </div>
              <div>
                <label style={{ display: 'block', fontSize: '0.8rem', fontWeight: 600, marginBottom: '5px', color: '#374151' }}>Password *</label>
                <input
                  type="password"
                  required
                  value={inlineLoginForm.password}
                  onChange={(e) => setInlineLoginForm({ ...inlineLoginForm, password: e.target.value })}
                  placeholder="Enter password"
                  style={{ width: '100%', padding: '9px 12px', borderRadius: '8px', border: '1px solid #D1D5DB' }}
                />
              </div>
              <div style={{ display: 'flex', justifyContent: 'flex-end', gap: '10px', marginTop: '4px' }}>
                <button type="button" onClick={() => setShowInlineLoginModal(false)} className="fem-btn fem-btn-outline">
                  Cancel
                </button>
                <button type="submit" disabled={inlineLoginSubmitting} className="fem-btn fem-btn-gold">
                  {inlineLoginSubmitting ? 'Signing In...' : 'Sign In & Publish'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Winner Preview Modal */}
      {previewWinner && (
        <div className="fem-modal-backdrop" onClick={() => setPreviewWinner(null)}>
          <div className="fem-modal-box record-details-modal" style={{ maxWidth: '460px' }} onClick={(e) => e.stopPropagation()}>
            <div className="record-details-header">
              <h3 className="record-details-title">Winner Profile Preview</h3>
              <button type="button" onClick={() => setPreviewWinner(null)} className="record-details-close-btn" aria-label="Close">
                <X size={18} />
              </button>
            </div>
            <div style={{ padding: '20px' }}>
              <div style={{ display: 'flex', gap: '16px', alignItems: 'center', marginBottom: '16px' }}>
                {previewWinner.photo_url ? (
                  <img
                    src={resolvePhotoUrl(previewWinner.photo_url)}
                    alt={previewWinner.name}
                    style={{ width: '88px', height: '104px', objectFit: 'cover', objectPosition: 'top center', borderRadius: '12px', border: '1px solid #E5E7EB' }}
                  />
                ) : (
                  <div style={{ width: '88px', height: '104px', borderRadius: '12px', background: '#F3E8FF', color: '#6A1B9A', display: 'flex', alignItems: 'center', justifyContent: 'center', fontWeight: 700, fontSize: '1.5rem' }}>
                    {(previewWinner.name || 'W').charAt(0).toUpperCase()}
                  </div>
                )}
                <div>
                  <h4 style={{ margin: 0, fontSize: '1.15rem', fontWeight: 700, color: '#111827' }}>{previewWinner.name}</h4>
                  <div style={{ fontSize: '0.88rem', fontWeight: 600, color: '#6A1B9A', marginTop: '2px' }}>{previewWinner.category_name || 'Fempreneur Award'}</div>
                  {previewWinner.company && <div style={{ fontSize: '0.85rem', color: '#4B5563' }}>{previewWinner.company}</div>}
                  {previewWinner.city && <div style={{ fontSize: '0.8rem', color: '#6B7280' }}>{previewWinner.city}</div>}
                  <div style={{ marginTop: '6px', display: 'flex', gap: '6px', flexWrap: 'wrap' }}>
                    <span className="badge-track-honorary">{previewWinner.award_year || '2025'}</span>
                    <span style={{ fontSize: '0.72rem', fontWeight: 700, padding: '2px 8px', borderRadius: '999px', background: '#DCFCE7', color: '#166534' }}>
                      Published
                    </span>
                  </div>
                </div>
              </div>
              {previewWinner.impact_text && (
                <p style={{ fontSize: '0.88rem', color: '#374151', lineHeight: 1.55, margin: 0 }}>
                  {previewWinner.impact_text}
                </p>
              )}
            </div>
          </div>
        </div>
      )}

      {/* Speaker Preview Modal */}
      {previewSpeaker && (
        <div className="fem-modal-backdrop" onClick={() => setPreviewSpeaker(null)}>
          <div className="fem-modal-box record-details-modal" style={{ maxWidth: '460px' }} onClick={(e) => e.stopPropagation()}>
            <div className="record-details-header">
              <h3 className="record-details-title">Speaker Profile Preview</h3>
              <button type="button" onClick={() => setPreviewSpeaker(null)} className="record-details-close-btn" aria-label="Close">
                <X size={18} />
              </button>
            </div>
            <div style={{ padding: '20px' }}>
              <div style={{ display: 'flex', gap: '16px', alignItems: 'center', marginBottom: '16px' }}>
                <img
                  src={resolvePhotoUrl(previewSpeaker.photo_url) || '/images/speakers/speakers-keynote-real.png'}
                  alt={previewSpeaker.name}
                  style={{ width: '88px', height: '104px', objectFit: 'cover', objectPosition: 'top center', borderRadius: '12px', border: '1px solid #E5E7EB' }}
                />
                <div>
                  <h4 style={{ margin: 0, fontSize: '1.15rem', fontWeight: 700, color: '#111827' }}>{previewSpeaker.name}</h4>
                  <div style={{ fontSize: '0.88rem', fontWeight: 600, color: '#6A1B9A', marginTop: '2px' }}>{previewSpeaker.designation}</div>
                  <div style={{ fontSize: '0.85rem', color: '#4B5563' }}>{previewSpeaker.company}</div>
                  <div style={{ marginTop: '6px', display: 'flex', gap: '6px', flexWrap: 'wrap' }}>
                    <span className="badge-track-honorary">{previewSpeaker.event_edition || 'Fempreneur 2027'}</span>
                    <span style={{ fontSize: '0.72rem', fontWeight: 700, padding: '2px 8px', borderRadius: '999px', background: Number(previewSpeaker.is_active) === 1 ? '#DCFCE7' : '#FEE2E2', color: Number(previewSpeaker.is_active) === 1 ? '#166534' : '#991B1B' }}>
                      {Number(previewSpeaker.is_active) === 1 ? 'Active' : 'Inactive'}
                    </span>
                  </div>
                </div>
              </div>
              {previewSpeaker.category && (
                <div style={{ fontSize: '0.82rem', color: '#6B7280', marginBottom: '8px' }}>
                  <strong>Category:</strong> {previewSpeaker.category} &nbsp;|&nbsp; <strong>Order:</strong> {previewSpeaker.display_order ?? 0}
                </div>
              )}
              <p style={{ fontSize: '0.88rem', color: '#374151', lineHeight: 1.55, margin: 0 }}>
                {previewSpeaker.description || 'No description provided.'}
              </p>
            </div>
          </div>
        </div>
      )}

      {/* Edit Speaker Modal */}
      {editingSpeaker && (
        <div className="fem-modal-backdrop" onClick={() => setEditingSpeaker(null)}>
          <div className="fem-modal-box record-details-modal" style={{ maxWidth: '640px' }} onClick={(e) => e.stopPropagation()}>
            <div className="record-details-header">
              <h3 className="record-details-title">Edit Speaker</h3>
              <button type="button" onClick={() => setEditingSpeaker(null)} className="record-details-close-btn" aria-label="Close">
                <X size={18} />
              </button>
            </div>
            <form onSubmit={handleUpdateSpeaker} style={{ padding: '20px', display: 'grid', gap: '14px' }}>
              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '12px' }}>
                <div>
                  <label style={{ display: 'block', fontSize: '0.8rem', fontWeight: 600, marginBottom: '4px' }}>Speaker Name *</label>
                  <input
                    type="text"
                    required
                    value={editingSpeaker.name || ''}
                    onChange={(e) => setEditingSpeaker({ ...editingSpeaker, name: e.target.value })}
                    style={{ width: '100%', padding: '9px 11px', borderRadius: '8px', border: '1px solid #D1D5DB' }}
                  />
                </div>
                <div>
                  <label style={{ display: 'block', fontSize: '0.8rem', fontWeight: 600, marginBottom: '4px' }}>Designation *</label>
                  <input
                    type="text"
                    required
                    value={editingSpeaker.designation || ''}
                    onChange={(e) => setEditingSpeaker({ ...editingSpeaker, designation: e.target.value })}
                    style={{ width: '100%', padding: '9px 11px', borderRadius: '8px', border: '1px solid #D1D5DB' }}
                  />
                </div>
              </div>
              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '12px' }}>
                <div>
                  <label style={{ display: 'block', fontSize: '0.8rem', fontWeight: 600, marginBottom: '4px' }}>Company / Organization *</label>
                  <input
                    type="text"
                    required
                    value={editingSpeaker.company || ''}
                    onChange={(e) => setEditingSpeaker({ ...editingSpeaker, company: e.target.value })}
                    style={{ width: '100%', padding: '9px 11px', borderRadius: '8px', border: '1px solid #D1D5DB' }}
                  />
                </div>
                <div>
                  <label style={{ display: 'block', fontSize: '0.8rem', fontWeight: 600, marginBottom: '4px' }}>Category</label>
                  <input
                    type="text"
                    value={editingSpeaker.category || ''}
                    onChange={(e) => setEditingSpeaker({ ...editingSpeaker, category: e.target.value })}
                    style={{ width: '100%', padding: '9px 11px', borderRadius: '8px', border: '1px solid #D1D5DB' }}
                  />
                </div>
              </div>
              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr 1fr', gap: '12px' }}>
                <div>
                  <label style={{ display: 'block', fontSize: '0.8rem', fontWeight: 600, marginBottom: '4px' }}>Event / Edition</label>
                  <input
                    type="text"
                    value={editingSpeaker.event_edition || ''}
                    onChange={(e) => setEditingSpeaker({ ...editingSpeaker, event_edition: e.target.value })}
                    style={{ width: '100%', padding: '9px 11px', borderRadius: '8px', border: '1px solid #D1D5DB' }}
                  />
                </div>
                <div>
                  <label style={{ display: 'block', fontSize: '0.8rem', fontWeight: 600, marginBottom: '4px' }}>Display Order</label>
                  <input
                    type="number"
                    min="0"
                    value={editingSpeaker.display_order ?? 0}
                    onChange={(e) => setEditingSpeaker({ ...editingSpeaker, display_order: Number(e.target.value) })}
                    style={{ width: '100%', padding: '9px 11px', borderRadius: '8px', border: '1px solid #D1D5DB' }}
                  />
                </div>
                <div>
                  <label style={{ display: 'block', fontSize: '0.8rem', fontWeight: 600, marginBottom: '4px' }}>Status</label>
                  <select
                    value={Number(editingSpeaker.is_active) === 1 ? 1 : 0}
                    onChange={(e) => setEditingSpeaker({ ...editingSpeaker, is_active: Number(e.target.value) })}
                    style={{ width: '100%', padding: '9px 11px', borderRadius: '8px', border: '1px solid #D1D5DB', background: '#FFFFFF' }}
                  >
                    <option value={1}>Active</option>
                    <option value={0}>Inactive</option>
                  </select>
                </div>
              </div>
              <div>
                <label style={{ display: 'block', fontSize: '0.8rem', fontWeight: 600, marginBottom: '4px' }}>Description / Bio</label>
                <textarea
                  rows={3}
                  value={editingSpeaker.description || ''}
                  onChange={(e) => setEditingSpeaker({ ...editingSpeaker, description: e.target.value })}
                  style={{ width: '100%', padding: '9px 11px', borderRadius: '8px', border: '1px solid #D1D5DB' }}
                />
              </div>
              <div>
                <label style={{ display: 'block', fontSize: '0.8rem', fontWeight: 600, marginBottom: '4px' }}>Replace Profile Image (optional)</label>
                <input
                  type="file"
                  accept="image/*"
                  onChange={(e) => {
                    const file = e.target.files?.[0] || null;
                    setEditingSpeaker({ ...editingSpeaker, newProfilePicture: file });
                    setEditSpeakerPreview(file ? URL.createObjectURL(file) : null);
                  }}
                />
                {(editSpeakerPreview || editingSpeaker.photo_url) && (
                  <div style={{ marginTop: '8px' }}>
                    <img
                      src={editSpeakerPreview || resolvePhotoUrl(editingSpeaker.photo_url)}
                      alt="Speaker preview"
                      style={{ width: '76px', height: '88px', objectFit: 'cover', objectPosition: 'top center', borderRadius: '8px', border: '1px solid #D1D5DB' }}
                    />
                  </div>
                )}
              </div>
              <div style={{ display: 'flex', gap: '10px', justifyContent: 'flex-end' }}>
                <button type="button" onClick={() => setEditingSpeaker(null)} className="fem-btn fem-btn-outline">Cancel</button>
                <button type="submit" disabled={speakerSubmitting} className="fem-btn fem-btn-gold">
                  {speakerSubmitting ? 'Saving...' : 'Save Changes'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Greenpreneur 1:1 Record Details Modal */}
      {selectedRecord && !isEditing && (
        <div className="fem-modal-backdrop" onClick={() => setSelectedRecord(null)}>
          <div className="fem-modal-box record-details-modal" onClick={(e) => e.stopPropagation()}>
            <div className="record-details-header">
              <h3 className="record-details-title">Record Details</h3>
              <button
                type="button"
                onClick={() => setSelectedRecord(null)}
                className="record-details-close-btn"
                aria-label="Close"
              >
                <X size={18} />
              </button>
            </div>

            <div className="record-details-body">
              {/* Row 1: ID & Nominee Name */}
              <div className="record-field-row">
                <div className="record-field-col">
                  <label className="record-field-label">ID</label>
                  <div className="record-field-box">{selectedRecord.id}</div>
                </div>
                <div className="record-field-col">
                  <label className="record-field-label">NOMINEE NAME</label>
                  <div className="record-field-box">
                    {selectedRecord.nominee_name || selectedRecord.founder_name || <span className="not-provided">Not provided</span>}
                  </div>
                </div>
              </div>

              {/* Row 2: Business Name & Email */}
              <div className="record-field-row">
                <div className="record-field-col">
                  <label className="record-field-label">BUSINESS NAME</label>
                  <div className="record-field-box">
                    {selectedRecord.business_name || selectedRecord.venture_name || <span className="not-provided">Not provided</span>}
                  </div>
                </div>
                <div className="record-field-col">
                  <label className="record-field-label">EMAIL</label>
                  <div className="record-field-box">
                    {selectedRecord.email || <span className="not-provided">Not provided</span>}
                  </div>
                </div>
              </div>

              {/* Row 3: Phone & City */}
              <div className="record-field-row">
                <div className="record-field-col">
                  <label className="record-field-label">PHONE</label>
                  <div className="record-field-box">
                    {selectedRecord.phone || <span className="not-provided">Not provided</span>}
                  </div>
                </div>
                <div className="record-field-col">
                  <label className="record-field-label">CITY</label>
                  <div className="record-field-box">
                    {selectedRecord.city || <span className="not-provided">Not provided</span>}
                  </div>
                </div>
              </div>

              {/* Row 4: Category & Category Group */}
              <div className="record-field-row">
                <div className="record-field-col">
                  <label className="record-field-label">CATEGORY</label>
                  <div className="record-field-box">
                    {selectedRecord.category_name || selectedRecord.category || <span className="not-provided">Not provided</span>}
                  </div>
                </div>
                <div className="record-field-col">
                  <label className="record-field-label">CATEGORY GROUP</label>
                  <div className="record-field-box">
                    {selectedRecord.domain || selectedRecord.category_group || <span className="not-provided">Not provided</span>}
                  </div>
                </div>
              </div>

              {/* Row 5: Track & Package */}
              <div className="record-field-row">
                <div className="record-field-col">
                  <label className="record-field-label">TRACK</label>
                  <div className="record-field-box">
                    {selectedRecord.track || 'honorary'}
                  </div>
                </div>
                <div className="record-field-col">
                  <label className="record-field-label">PACKAGE</label>
                  <div className="record-field-box">
                    {selectedRecord.package || <span className="not-provided">Not provided</span>}
                  </div>
                </div>
              </div>

              {/* Row 6: Package Amount & Status */}
              <div className="record-field-row">
                <div className="record-field-col">
                  <label className="record-field-label">PACKAGE AMOUNT</label>
                  <div className="record-field-box">
                    {selectedRecord.package_amount ? `₹${Number(selectedRecord.package_amount).toLocaleString()}` : <span className="not-provided">Not provided</span>}
                  </div>
                </div>
                <div className="record-field-col">
                  <label className="record-field-label">STATUS</label>
                  <div className="record-field-box">
                    {selectedRecord.status || 'pending'}
                  </div>
                </div>
              </div>

              {/* Nominee Photo Section */}
              <div className="record-media-section">
                <div className="record-media-header">
                  <label className="record-field-label">NOMINEE PHOTO</label>
                  {selectedRecord.profile_picture && (
                    <a
                      href={selectedRecord.profile_picture}
                      target="_blank"
                      rel="noreferrer"
                      className="view-download-link"
                    >
                      View / Download File
                    </a>
                  )}
                </div>
                <div className="record-media-box">
                  {selectedRecord.profile_picture ? (
                    <img
                      src={selectedRecord.profile_picture}
                      alt="Nominee"
                      className="record-photo-preview"
                    />
                  ) : (
                    <div className="not-provided-media">
                      <Users size={28} color="#94a3b8" />
                      <span>Not provided</span>
                    </div>
                  )}
                </div>
              </div>

              {/* Business Logo Section */}
              <div className="record-media-section">
                <div className="record-media-header">
                  <label className="record-field-label">BUSINESS LOGO</label>
                  {selectedRecord.business_logo && (
                    <a
                      href={selectedRecord.business_logo}
                      target="_blank"
                      rel="noreferrer"
                      className="view-download-link"
                    >
                      View / Download File
                    </a>
                  )}
                </div>
                <div className="record-media-box">
                  {selectedRecord.business_logo ? (
                    <img
                      src={selectedRecord.business_logo}
                      alt="Business Logo"
                      className="record-logo-preview"
                    />
                  ) : (
                    <div className="not-provided-media">
                      <FileText size={28} color="#94a3b8" />
                      <span>Not provided</span>
                    </div>
                  )}
                </div>
              </div>

              {/* Description / Pitch (if provided) */}
              {selectedRecord.description && (
                <div style={{ marginTop: '16px' }}>
                  <label className="record-field-label">WORK & IMPACT / PITCH</label>
                  <div className="record-field-box" style={{ minHeight: '80px', alignItems: 'flex-start', lineHeight: 1.6, padding: '12px 14px' }}>
                    {selectedRecord.description}
                  </div>
                </div>
              )}

              {/* Created At & Updated At Row */}
              <div className="record-field-row" style={{ marginTop: '16px' }}>
                <div className="record-field-col">
                  <label className="record-field-label">CREATED AT</label>
                  <div className="record-field-box">
                    {selectedRecord.created_at ? new Date(selectedRecord.created_at).toISOString() : <span className="not-provided">Not provided</span>}
                  </div>
                </div>
                <div className="record-field-col">
                  <label className="record-field-label">UPDATED AT</label>
                  <div className="record-field-box">
                    {selectedRecord.updated_at ? new Date(selectedRecord.updated_at).toISOString() : (selectedRecord.created_at ? new Date(selectedRecord.created_at).toISOString() : <span className="not-provided">Not provided</span>)}
                  </div>
                </div>
              </div>

              {/* Bottom Actions: Manage Nomination Status & Edit Button */}
              <div className="record-details-footer">
                <div className="manage-status-group">
                  <div className="record-field-label" style={{ marginBottom: '8px' }}>MANAGE NOMINATION STATUS</div>
                  <div className="status-buttons-row">
                    {['pending', 'vetting', 'approved', 'rejected'].map((st) => {
                      const isActive = (selectedRecord.status || 'pending').toLowerCase() === st;
                      return (
                        <button
                          key={st}
                          type="button"
                          onClick={() => handleUpdateStatus(selectedRecord.id, st)}
                          className={`status-action-pill ${st} ${isActive ? 'active' : ''}`}
                        >
                          {st.charAt(0).toUpperCase() + st.slice(1)}
                        </button>
                      );
                    })}
                    <button
                      type="button"
                      onClick={() => handleUpdateStatus(selectedRecord.id, 'winner')}
                      className={`status-action-pill winner ${(selectedRecord.status || '').toLowerCase() === 'winner' ? 'active' : ''}`}
                    >
                      🏆 Make Winner
                    </button>
                  </div>
                </div>

                <button
                  type="button"
                  onClick={() => {
                    setEditForm({
                      id: selectedRecord.id,
                      nominee_name: selectedRecord.nominee_name || selectedRecord.founder_name || '',
                      business_name: selectedRecord.business_name || selectedRecord.venture_name || '',
                      email: selectedRecord.email || '',
                      phone: selectedRecord.phone || '',
                      city: selectedRecord.city || '',
                      description: selectedRecord.description || '',
                    });
                    setIsEditing(true);
                  }}
                  className="edit-details-btn"
                >
                  EDIT DETAILS / PHOTO
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Edit Details & Photo Modal */}
      {isEditing && editForm && (
        <div className="fem-modal-backdrop" onClick={() => setIsEditing(false)}>
          <div className="fem-modal-box record-details-modal" onClick={(e) => e.stopPropagation()}>
            <div className="record-details-header">
              <h3 className="record-details-title">Edit Record Details</h3>
              <button
                type="button"
                onClick={() => setIsEditing(false)}
                className="record-details-close-btn"
              >
                <X size={18} />
              </button>
            </div>

            <form onSubmit={handleSaveEdit} className="record-details-body">
              <div className="record-field-row">
                <div className="record-field-col">
                  <label className="record-field-label">NOMINEE NAME</label>
                  <input
                    type="text"
                    value={editForm.nominee_name || ''}
                    onChange={(e) => setEditForm({ ...editForm, nominee_name: e.target.value })}
                    className="record-edit-input"
                    required
                  />
                </div>
                <div className="record-field-col">
                  <label className="record-field-label">BUSINESS NAME</label>
                  <input
                    type="text"
                    value={editForm.business_name || ''}
                    onChange={(e) => setEditForm({ ...editForm, business_name: e.target.value })}
                    className="record-edit-input"
                    required
                  />
                </div>
              </div>

              <div className="record-field-row">
                <div className="record-field-col">
                  <label className="record-field-label">EMAIL</label>
                  <input
                    type="email"
                    value={editForm.email || ''}
                    onChange={(e) => setEditForm({ ...editForm, email: e.target.value })}
                    className="record-edit-input"
                    required
                  />
                </div>
                <div className="record-field-col">
                  <label className="record-field-label">PHONE</label>
                  <input
                    type="text"
                    value={editForm.phone || ''}
                    onChange={(e) => setEditForm({ ...editForm, phone: e.target.value })}
                    className="record-edit-input"
                  />
                </div>
              </div>

              <div className="record-field-row">
                <div className="record-field-col">
                  <label className="record-field-label">CITY & STATE</label>
                  <input
                    type="text"
                    value={editForm.city || ''}
                    onChange={(e) => setEditForm({ ...editForm, city: e.target.value })}
                    className="record-edit-input"
                  />
                </div>
                <div className="record-field-col">
                  <label className="record-field-label">UPDATE NOMINEE PHOTO</label>
                  <input
                    type="file"
                    accept="image/*"
                    onChange={(e) => setEditForm({ ...editForm, profilePictureFile: e.target.files[0] })}
                    className="record-edit-input"
                    style={{ padding: '7px 10px' }}
                  />
                </div>
              </div>

              <div style={{ marginTop: '12px' }}>
                <label className="record-field-label">WORK & IMPACT SUMMARY / PITCH</label>
                <textarea
                  value={editForm.description || ''}
                  onChange={(e) => setEditForm({ ...editForm, description: e.target.value })}
                  className="record-edit-input"
                  rows={4}
                  style={{ resize: 'vertical' }}
                />
              </div>

              <div className="record-details-footer" style={{ justifyContent: 'flex-end', gap: '12px' }}>
                <button
                  type="button"
                  onClick={() => setIsEditing(false)}
                  className="fem-btn fem-btn-outline"
                  style={{ padding: '10px 18px' }}
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="edit-details-btn"
                >
                  Save Changes
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
