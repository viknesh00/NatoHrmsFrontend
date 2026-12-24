import { render, screen } from '@testing-library/react';
import App from "./App";

// Keep the worker-backed assistant out of the router smoke tests.
vi.mock("../features/Chat/Chat", () => ({ default: () => <div>HR Assistant</div> }));
vi.mock("../shared/services/Apiservice", () => ({
  getRequest: vi.fn().mockResolvedValue({ data: [] }),
  getPublicRequest: vi.fn(),
  postRequest: vi.fn(),
  postPublicRequest: vi.fn(),
  putRequest: vi.fn(),
  deleteRequest: vi.fn(),
}));

test('renders the public landing page for a visitor', async () => {
  window.history.replaceState({}, '', '/');
  render(<App />);
  expect(await screen.findByRole('heading', { name: 'Bring your people operations into focus.' })).toBeInTheDocument();
});

test('redirects a visitor opening a protected URL to sign in', async () => {
  window.history.replaceState({}, '', '/employees/edit-employee/test@example.com');
  render(<App />);
  expect(await screen.findByRole('heading', { name: 'Welcome back' })).toBeInTheDocument();
  expect(window.location.pathname).toBe('/login');
});

test('blocks the employee details form without a valid secure link', async () => {
  window.history.replaceState({}, '', '/employee-details');
  render(<App />);
  expect(await screen.findByRole('heading', { name: 'This employee form link is unavailable' })).toBeInTheDocument();
  expect(screen.queryByRole('button', { name: 'Submit' })).not.toBeInTheDocument();
  expect(window.location.pathname).toBe('/employee-details');
  expect(screen.queryByRole('heading', { name: 'Welcome back' })).not.toBeInTheDocument();
});
