import { createClient } from 'https://cdn.jsdelivr.net/npm/@supabase/supabase-js@2.95.0/+esm';
const { url, publishableKey } = window.HAPPYPAWS_SUPABASE;
const db = createClient(url, publishableKey);
const $ = (id) => document.getElementById(id);
let products = [], orders = [];
const rupees = value => '₹' + Number(value || 0).toLocaleString('en-IN',{maximumFractionDigits:2});
function notice(message, error=false){$('notice').textContent=message;$('notice').className=error?'error':'';}
function cell(row,value){const td=document.createElement('td');td.textContent=String(value ?? '');row.append(td);return td;}
function btn(label,click,cls='secondary'){const b=document.createElement('button');b.type='button';b.className=cls;b.textContent=label;b.onclick=click;return b;}
function resetForm(){$('product-form').reset();$('product-id').value='';$('cost').value=0;$('stock').value=0;}
async function load(){
 const [p,o,c]=await Promise.all([
 db.from('products').select('*').order('created_at',{ascending:false}),
 db.from('orders').select('*').order('created_at',{ascending:false}).limit(300),db.from('product_costs').select('*')
 ]);
 if(p.error||o.error||c.error)throw new Error(p.error?.message || o.error?.message || c.error?.message);
 const prices=new Map(c.data.map(x=>[x.product_id,x.cost_price])); products=p.data.map(x=>({...x,cost_price:prices.get(x.id)??0}));orders=o.data;
 $('count-products').textContent=products.length;
 $('count-low').textContent=products.filter(x=>x.stock<=5).length;
 $('count-orders').textContent=orders.length;
 $('revenue').textContent=rupees(orders.filter(x=>x.status==='delivered'&&x.payment_status==='paid').reduce((n,x)=>n+Number(x.total),0));
 const productRows=$('product-rows');productRows.replaceChildren();
 for(const p of products){
 const tr=document.createElement('tr');cell(tr,p.brand+' — '+p.name);cell(tr,rupees(p.price));cell(tr,p.stock);cell(tr,p.is_active?'Yes':'No');
 const action=document.createElement('td');action.append(btn('Edit',()=>editProduct(p)));action.append(' ');action.append(btn('Delete',()=>deleteProduct(p),'danger'));tr.append(action);productRows.append(tr);
 }
 if(!products.length){const tr=document.createElement('tr');cell(tr,'No products yet. Add your first real product above.');productRows.append(tr);}
 const orderRows=$('order-rows');orderRows.replaceChildren();
 for(const o of orders){
 const tr=document.createElement('tr');cell(tr,new Date(o.created_at).toLocaleDateString('en-IN'));cell(tr,o.customer_name+' · '+o.phone);cell(tr,rupees(o.total));cell(tr,o.payment_method+' / '+o.payment_status);
 const td=document.createElement('td');const sel=document.createElement('select');for(const status of ['pending','confirmed','packed','out_for_delivery','delivered','cancelled']){const opt=document.createElement('option');opt.value=status;opt.textContent=status.replaceAll('_',' ');sel.append(opt);}sel.value=o.status;
 sel.onchange=async()=>{const {error}=await db.from('orders').update({status:sel.value}).eq('id',o.id);if(error){notice(error.message,true);sel.value=o.status;}else{notice('Order updated');await load();}};
 td.append(sel);tr.append(td);orderRows.append(tr);
 }if(!orders.length){const tr=document.createElement('tr');cell(tr,'No orders yet');orderRows.append(tr);}
}
function editProduct(p){$('product-id').value=p.id;for(const [field,value] of Object.entries({'product-name':p.name,brand:p.brand,category:p.category,weight:p.weight,price:p.price,cost:p.cost_price,stock:p.stock,image:p.image_url,description:p.description}))$(field).value=value??'';$('active').checked=p.is_active;$('product-name').focus();}
async function deleteProduct(p){if(!confirm('Permanently delete '+p.name+'? This may affect existing order references.'))return;const {error}=await db.from('products').delete().eq('id',p.id);if(error)notice(error.message,true);else{notice('Product deleted');await load();}}
$('product-form').onsubmit=async e=>{
 e.preventDefault();
 const id=$('product-id').value;
 const payload={name:$('product-name').value.trim(),brand:$('brand').value.trim(),category:$('category').value,weight:$('weight').value.trim(),price:Number($('price').value),stock:Number($('stock').value),image_url:$('image').value.trim(),description:$('description').value.trim(),is_active:$('active').checked};
 if(!payload.brand||!Number.isInteger(payload.stock)){notice('Enter a brand and whole-number stock quantity',true);return;}
 const response=id?await db.from('products').update(payload).eq('id',id).select('id').single():await db.from('products').insert(payload).select('id').single();
 if(response.error){notice(response.error.message,true);return;}const savedCost=await db.from('product_costs').upsert({product_id:response.data.id,cost_price:Number($('cost').value||0)});if(savedCost.error){notice('Product saved, cost update failed: '+savedCost.error.message,true);return;}notice('Product saved');resetForm();await load();
};
$('clear-form').onclick=resetForm;
$('login-form').onsubmit=async e=>{e.preventDefault();const {error}=await db.auth.signInWithPassword({email:$('email').value,password:$('password').value});if(error)notice(error.message,true);else await refresh();};
$('signup').onclick=async()=>{const email=$('email').value,password=$('password').value;if(!email||password.length<8){notice('Enter email and a password with at least 8 characters',true);return;}const {error}=await db.auth.signUp({email,password});notice(error?error.message:'Account request submitted. Verify your email if prompted, then sign in. The owner must grant admin access.',!!error);};
$('signout').onclick=async()=>{await db.auth.signOut();await refresh();};
async function refresh(){
 const {data:{user},error}=await db.auth.getUser();
 if(error&&error.name!=='AuthSessionMissingError')notice(error.message,true);
 $('login-view').classList.toggle('hidden',!!user);$('signout').classList.toggle('hidden',!user);$('dashboard').classList.add('hidden');$('denied-view').classList.add('hidden');
 if(!user)return;
 try{
 const {data,error:readError}=await db.from('products').select('id,is_active').eq('is_active',false).limit(1);
 if(readError)throw readError;
 // Private products alone cannot prove membership when there are zero draft products.
 // Use a deliberately empty admin-only table read: RLS hides it from non-admins,
 // so the owner must be checked through an RPC with explicit boolean result.
 const {data:isAdmin,error:checkError}=await db.rpc('is_store_admin');
 if(checkError)throw checkError;
 if(!isAdmin){$('denied-view').classList.remove('hidden');return;}
 $('dashboard').classList.remove('hidden');await load();
 }catch(err){notice(err.message,true);}
}
await refresh();
