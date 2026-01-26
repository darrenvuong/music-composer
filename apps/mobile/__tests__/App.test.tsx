import { render, screen } from '@testing-library/react-native';
import App from '../App';

describe('App', () => {
  it('renders Music Composer text', () => {
    render(<App />);
    expect(screen.getByText('Music Composer')).toBeOnTheScreen();
  });
});
