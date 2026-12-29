import { AppLayout } from './components/layout/AppLayout';
import { BenchmarkDashboard } from './features/benchmarks/BenchmarkDashboard';

function App() {
    return (
        <AppLayout>
            <BenchmarkDashboard />
        </AppLayout>
    );
}

export default App;
