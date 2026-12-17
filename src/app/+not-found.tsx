import { Redirect } from 'expo-router';

/** An old or mistyped address goes to Today. */
export default function NotFound() { return <Redirect href="/" />; }
