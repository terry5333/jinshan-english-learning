import { useEffect, useMemo, useState } from 'react';
import { addDoc, collection, deleteDoc, doc, onSnapshot, query, setDoc, updateDoc, where } from 'firebase/firestore';
import { db } from './firebase.js';

export function useCollection(name, filters = [], enabled = true) {
  const serializedFilters = JSON.stringify(filters);
  const parsedFilters = useMemo(() => JSON.parse(serializedFilters), [serializedFilters]);
  const [state, setState] = useState({ data: [], loading: enabled, error: null });
  useEffect(() => {
    if (!enabled) { setState({ data: [], loading: false, error: null }); return; }
    if (!db) { setState({ data: [], loading: false, error: new Error('Firebase 尚未設定') }); return; }
    setState({ data: [], loading: true, error: null });
    const constraints = parsedFilters.map(([field, operator, value]) => where(field, operator, value));
    const ref = collection(db, name);
    const target = constraints.length ? query(ref, ...constraints) : ref;
    return onSnapshot(target, (snapshot) => {
      setState({ data: snapshot.docs.map((item) => ({ id: item.id, ...item.data() })), loading: false, error: null });
    }, (error) => setState({ data: [], loading: false, error }));
  }, [name, parsedFilters, enabled]);
  return state;
}

export function useDocument(name, id, enabled = true) {
  const [state, setState] = useState({ data: null, loading: enabled, error: null });
  useEffect(() => {
    if (!enabled || !id) { setState({ data: null, loading: false, error: null }); return; }
    if (!db) { setState({ data: null, loading: false, error: new Error('Firebase 尚未設定') }); return; }
    setState({ data: null, loading: true, error: null });
    return onSnapshot(doc(db, name, id), (snapshot) => {
      setState({ data: snapshot.exists() ? { id: snapshot.id, ...snapshot.data() } : null, loading: false, error: null });
    }, (error) => setState({ data: null, loading: false, error }));
  }, [name, id, enabled]);
  return state;
}

export async function createRecord(name, values) {
  if (!db) throw new Error('Firebase 尚未設定');
  return addDoc(collection(db, name), values);
}
export async function updateRecord(name, id, values) {
  if (!db) throw new Error('Firebase 尚未設定');
  return updateDoc(doc(db, name, id), values);
}
export async function setRecord(name, id, values, merge = false) {
  if (!db) throw new Error('Firebase 尚未設定');
  return setDoc(doc(db, name, id), values, { merge });
}
export async function deleteRecord(name, id) {
  if (!db) throw new Error('Firebase 尚未設定');
  return deleteDoc(doc(db, name, id));
}
