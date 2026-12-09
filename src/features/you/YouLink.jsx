import { Link, useInRouterContext } from 'react-router-dom';

export default function YouLink({ to, children, state = undefined, ...props }) {
  return useInRouterContext() ? <Link to={to} state={state} {...props}>{children}</Link> : <a href={to} {...props}>{children}</a>;
}