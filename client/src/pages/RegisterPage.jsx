import { useState } from 'react';
import { Link,useNavigate } from 'react-router-dom';
import { useAuth } from '../app/providers/AuthProvider';
import { apiError } from '../services/api';

export default function RegisterPage() {
  const [form,setForm] = useState({username:'',mobile:'',email:'',password:'',retype:''});
  const [msg,setMsg] = useState({text:'',error:false});
  const [loading,setLoading] = useState(false);
  const {register} = useAuth();
  const navigate = useNavigate();

  const submit = async (event) => {
    event.preventDefault();
    setMsg({text:'',error:false});

    if (Object.values(form).some((value) => !value)) {
      setMsg({text:'All fields are required.',error:true});
      return;
    }
    if (form.password !== form.retype) {
      setMsg({text:'Passwords do not match.',error:true});
      return;
    }
    if (form.password.length < 8) {
      setMsg({text:'Password must be at least 8 characters.',error:true});
      return;
    }

    setLoading(true);
    try {
      await register(form);
      setMsg({text:'Registration successful.',error:false});
      navigate('/account',{replace:true});
    } catch (error) {
      setMsg({text:apiError(error),error:true});
    } finally {
      setLoading(false);
    }
  };

  return (
    <main className="page-wrap" style={{maxWidth:460}}>
      <div className="panel">
        <h1 style={{textAlign:'center'}}>Register</h1>
        {msg.text && <p style={{color:msg.error?'#b00020':'#008a38'}}>{msg.text}</p>}
        <form onSubmit={submit}>
          {{
            username:'Username',
            mobile:'Mobile',
            email:'Email',
            password:'Password',
            retype:'Retype Password'
          }&&Object.entries({
            username:'Username',
            mobile:'Mobile',
            email:'Email',
            password:'Password',
            retype:'Retype Password'
          }).map(([key,label])=><label key={key}>{label}<input className="input" type={key==='password'||key==='retype'?'password':key==='email'?'email':'text'} value={form[key]} onChange={e=>setForm({...form,[key]:e.target.value})}/></label>)}
          <button className="primary-btn" style={{width:'100%'}} disabled={loading}>
            {loading?'Registering...':'Register'}
          </button>
        </form>
        <p style={{textAlign:'center'}}>
          Already registered? <Link to="/login"><b>Login</b></Link>
        </p>
      </div>
    </main>
  );
}