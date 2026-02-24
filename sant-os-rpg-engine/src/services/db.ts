export interface SaveFile {
  id?: number;
  title: string;
  description: string;
  data: any;
  updated_at?: string;
}

export interface User {
  id: number;
  username: string;
}

let currentUserId: number | null = null;

export function setAuthToken(userId: number | null) {
  currentUserId = userId;
  if (userId) {
    localStorage.setItem('santos_user_id', userId.toString());
  } else {
    localStorage.removeItem('santos_user_id');
  }
}

export function getAuthToken(): number | null {
  if (!currentUserId) {
    const stored = localStorage.getItem('santos_user_id');
    if (stored) currentUserId = parseInt(stored, 10);
  }
  return currentUserId;
}

export async function login(username: string, password: string): Promise<User | null> {
  try {
    const response = await fetch('/api/auth/login', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ username, password }),
    });
    
    if (!response.ok) throw new Error('Login failed');
    
    const data = await response.json();
    setAuthToken(data.id);
    return { id: data.id, username: data.username };
  } catch (error) {
    console.error('Login Error:', error);
    return null;
  }
}

export async function register(username: string, password: string): Promise<User | null> {
  try {
    const response = await fetch('/api/auth/register', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ username, password }),
    });
    
    if (!response.ok) throw new Error('Registration failed');
    
    const data = await response.json();
    setAuthToken(data.id);
    return { id: data.id, username: data.username };
  } catch (error) {
    console.error('Register Error:', error);
    return null;
  }
}

export function logout() {
  setAuthToken(null);
}

function getHeaders() {
  const headers: any = { 'Content-Type': 'application/json' };
  const userId = getAuthToken();
  if (userId) {
    headers['x-user-id'] = userId.toString();
  }
  return headers;
}

export async function saveGame(save: SaveFile): Promise<number | null> {
  try {
    const method = save.id ? 'PUT' : 'POST';
    const url = save.id ? `/api/saves/${save.id}` : '/api/saves';
    
    const response = await fetch(url, {
      method,
      headers: getHeaders(),
      body: JSON.stringify(save),
    });
    
    if (!response.ok) throw new Error('Network response was not ok');
    
    const result = await response.json();
    return result.id || save.id;
  } catch (error) {
    console.error('Save Game Error:', error);
    return null;
  }
}

export async function listSaves(): Promise<SaveFile[]> {
  try {
    const response = await fetch('/api/saves', {
      headers: getHeaders()
    });
    if (!response.ok) throw new Error('Network response was not ok');
    return await response.json();
  } catch (error) {
    console.error('List Saves Error:', error);
    return [];
  }
}

export async function loadSave(id: number): Promise<SaveFile | null> {
  try {
    const response = await fetch(`/api/saves/${id}`, {
      headers: getHeaders()
    });
    if (!response.ok) throw new Error('Network response was not ok');
    return await response.json();
  } catch (error) {
    console.error('Load Save Error:', error);
    return null;
  }
}
