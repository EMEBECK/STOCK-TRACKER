import { supabase } from './lib/supabase';

export const fetchInventory = async (search = '', status = '') => {
  let query = supabase
    .from('items')
    .select('*')
    .order('created_at', { ascending: false });

  if (search) {
    query = query.or(`name.ilike.%${search}%,sku.ilike.%${search}%`);
  }

  const { data, error } = await query;

  if (error) throw error;

  const itemsWithStatus = data.map(item => ({
    ...item,
    is_low_stock: item.quantity <= item.threshold
  }));

  if (status) {
    if (status === 'out_of_stock') return itemsWithStatus.filter(i => i.quantity === 0);
    if (status === 'low_stock') return itemsWithStatus.filter(i => i.quantity > 0 && i.is_low_stock);
    if (status === 'healthy') return itemsWithStatus.filter(i => i.quantity > 0 && !i.is_low_stock);
  }

  return itemsWithStatus;
};

export const createItem = async (itemData: any) => {
  const id = crypto.randomUUID();
  const price_per_unit = itemData.price || 0;
  const total_amount = (itemData.quantity || 0) * price_per_unit;
  const report_date = new Date().toISOString().split('T')[0];

  const { data: item, error: itemError } = await supabase
    .from('items')
    .insert([{ ...itemData, id, price_per_unit, total_amount }])
    .select()
    .single();

  if (itemError) throw itemError;

  const { error: logError } = await supabase
    .from('stock_logs')
    .insert([{
      item_id: id,
      item_name: itemData.name,
      change_amount: itemData.quantity,
      update_type: 'Add Item',
      reason: 'Initial stock',
      price_per_unit,
      total_amount,
      report_date
    }]);

  if (logError) throw logError;

  await supabase
    .from('daily_reports')
    .upsert({ report_date }, { onConflict: 'report_date' });

  return { ...item, is_low_stock: item.quantity <= item.threshold };
};

export const updateStock = async (id: string, payload: any) => {
  const { change_amount, update_type, reason, price_per_unit, total_amount } = payload;
  
  const { data: item, error: fetchError } = await supabase
    .from('items')
    .select('name, quantity, threshold')
    .eq('id', id)
    .single();

  if (fetchError) throw fetchError;

  const finalChange = update_type === 'sale' ? -Math.abs(change_amount) : change_amount;
  const newQuantity = item.quantity + finalChange;

  if (newQuantity < 0) throw new Error('Stock cannot drop below zero');

  const report_date = new Date().toISOString().split('T')[0];

  const { data: updatedItem, error: updateError } = await supabase
    .from('items')
    .update({ 
      quantity: newQuantity, 
      price_per_unit, 
      total_amount, 
      updated_at: new Date().toISOString() 
    })
    .eq('id', id)
    .select()
    .single();

  if (updateError) throw updateError;

  const { error: logError } = await supabase
    .from('stock_logs')
    .insert([{
      item_id: id,
      item_name: item.name,
      change_amount: finalChange,
      update_type,
      reason,
      price_per_unit,
      total_amount,
      report_date
    }]);

  if (logError) throw logError;

  await supabase
    .from('daily_reports')
    .upsert({ report_date }, { onConflict: 'report_date' });

  return { ...updatedItem, is_low_stock: updatedItem.quantity <= updatedItem.threshold };
};

export const updateItem = async (id: string, itemData: any) => {
  const { name, category } = itemData;
  const report_date = new Date().toISOString().split('T')[0];

  const { data: updatedItem, error: updateError } = await supabase
    .from('items')
    .update({ name, category, updated_at: new Date().toISOString() })
    .eq('id', id)
    .select()
    .single();

  if (updateError) throw updateError;

  const { error: logError } = await supabase
    .from('stock_logs')
    .insert([{
      item_id: id,
      item_name: name,
      change_amount: 0,
      update_type: 'Edit Item',
      reason: 'Updated name/category',
      report_date
    }]);

  if (logError) throw logError;

  await supabase
    .from('daily_reports')
    .upsert({ report_date }, { onConflict: 'report_date' });

  return { ...updatedItem, is_low_stock: updatedItem.quantity <= updatedItem.threshold };
};

export const fetchCategories = async () => {
  const { data, error } = await supabase
    .from('items')
    .select('category')
    .not('category', 'is', null)
    .neq('category', '');

  if (error) throw error;
  
  const categories = Array.from(new Set(data.map(r => r.category)));
  return categories;
};

export const fetchActivityReports = async () => {
  const { data, error } = await supabase
    .from('stock_logs')
    .select('report_date')
    .not('report_date', 'is', null)
    .order('report_date', { ascending: false });

  if (error) throw error;
  
  const dates = Array.from(new Set(data.map(r => r.report_date)));
  return dates;
};

export const fetchReportByDate = async (date: string) => {
  const { data, error } = await supabase
    .from('stock_logs')
    .select('*')
    .eq('report_date', date)
    .order('timestamp', { ascending: false });

  if (error) throw error;
  return data;
};

export const getItemById = async (id: string) => {
  const { data: item, error: itemError } = await supabase
    .from('items')
    .select('*')
    .eq('id', id)
    .single();

  if (itemError) throw itemError;

  const { data: logs, error: logsError } = await supabase
    .from('stock_logs')
    .select('*')
    .eq('item_id', id)
    .order('timestamp', { ascending: false });

  if (logsError) throw logsError;

  return { 
    ...item, 
    is_low_stock: item.quantity <= item.threshold,
    logs 
  };
};

export const verifyPassword = async (password: string) => {
  const { data, error } = await supabase
    .from('app_settings')
    .select('value')
    .eq('key', 'manager_password')
    .single();

  if (error && error.code !== 'PGRST116') throw error;

  let storedPassword = data?.value;
  
  if (!storedPassword) {
    return { success: false, error: 'Manager password not set. Please set it in Supabase app_settings table.' };
  }

  const encoder = new TextEncoder();
  const dataArray = encoder.encode(password);
  const hashBuffer = await crypto.subtle.digest('SHA-256', dataArray);
  const hashArray = Array.from(new Uint8Array(hashBuffer));
  const inputHash = hashArray.map(b => b.toString(16).padStart(2, '0')).join('');

  if (inputHash === storedPassword) {
    return { success: true, data: { authorized: true } };
  } else {
    return { success: false, error: 'Incorrect password' };
  }
};

export const changePassword = async (currentPassword: string, newPassword: string) => {
  const { data, error: fetchError } = await supabase
    .from('app_settings')
    .select('value')
    .eq('key', 'manager_password')
    .single();

  if (fetchError) throw fetchError;

  const encoder = new TextEncoder();
  const currentData = encoder.encode(currentPassword);
  const currentHashBuffer = await crypto.subtle.digest('SHA-256', currentData);
  const currentHashArray = Array.from(new Uint8Array(currentHashBuffer));
  const currentHash = currentHashArray.map(b => b.toString(16).padStart(2, '0')).join('');

  if (currentHash !== data.value) {
    throw new Error('Current password incorrect');
  }

  const newData = encoder.encode(newPassword);
  const newHashBuffer = await crypto.subtle.digest('SHA-256', newData);
  const newHashArray = Array.from(new Uint8Array(newHashBuffer));
  const newHash = newHashArray.map(b => b.toString(16).padStart(2, '0')).join('');

  const { error: updateError } = await supabase
    .from('app_settings')
    .update({ value: newHash, updated_at: new Date().toISOString() })
    .eq('key', 'manager_password');

  if (updateError) throw updateError;

  return { success: true };
};
