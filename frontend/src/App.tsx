    // ==============================================================================
    // React Frontend for Brent Oil Price Change Point Dashboard
    // This React component fetches data from the Flask backend and visualizes it.
    // ==============================================================================

    import React, { useState, useEffect } from 'react';
    import { Line } from 'react-chartjs-2';
    import { Chart as ChartJS, CategoryScale, LinearScale, PointElement, LineElement, Title, Tooltip, Legend } from 'chart.js';
    import { CalendarDays, DollarSign, ArrowUp, ArrowDown } from 'lucide-react'; // Icons for dashboard

    // Register Chart.js components
    ChartJS.register(CategoryScale, LinearScale, PointElement, LineElement, Title, Tooltip, Legend);

    function App() {
      const [oilData, setOilData] = useState([]);
      const [changePointInfo, setChangePointInfo] = useState(null);
      const [loading, setLoading] = useState(true);
      const [error, setError] = useState(null);

      // Fetch data from Flask backend
      useEffect(() => {
        const fetchData = async () => {
          try {
            const response = await fetch('http://127.0.0.1:5000/api/oil_data');
            if (!response.ok) {
              throw new Error(`HTTP error! status: ${response.status}`);
            }
            const data = await response.json();
            setOilData(data.prices);
            setChangePointInfo({
              index: data.change_point_index,
              date: data.change_point_date,
              meanBefore: data.mean_before,
              meanAfter: data.mean_after,
            });
            setLoading(false);
          } catch (e) {
            console.error("Failed to fetch data:", e);
            setError("Failed to load data. Please ensure the Flask backend is running.");
            setLoading(false);
          }
        };

        fetchData();
      }, []);

      // Prepare data for Chart.js
      const chartLabels = oilData.map(d => d.Date);
      const chartPrices = oilData.map(d => d['Brent Oil Price']);

      // Create datasets for Chart.js, including the mean lines
      const datasets = [
        {
          label: 'Brent Oil Price',
          data: chartPrices,
          borderColor: '#0077b6',
          backgroundColor: 'rgba(0, 119, 182, 0.2)',
          pointRadius: 0,
          fill: false,
          tension: 0.1,
        },
      ];

      if (changePointInfo) {
        const { index, meanBefore, meanAfter } = changePointInfo;

        // Data for mean before change point
        const meanBeforeData = Array(oilData.length).fill(null);
        for (let i = 0; i <= index; i++) {
          meanBeforeData[i] = meanBefore;
        }

        // Data for mean after change point
        const meanAfterData = Array(oilData.length).fill(null);
        for (let i = index; i < oilData.length; i++) {
          meanAfterData[i] = meanAfter;
        }

        datasets.push({
          label: `Mean Before (${meanBefore.toFixed(2)})`,
          data: meanBeforeData,
          borderColor: 'black',
          borderWidth: 2,
          pointRadius: 0,
          fill: false,
          tension: 0,
        });

        datasets.push({
          label: `Mean After (${meanAfter.toFixed(2)})`,
          data: meanAfterData,
          borderColor: 'red',
          borderWidth: 2,
          pointRadius: 0,
          fill: false,
          tension: 0,
        });
      }

      const chartData = {
        labels: chartLabels,
        datasets: datasets,
      };

      const chartOptions = {
        responsive: true,
        maintainAspectRatio: false, // Allows chart to fill container
        plugins: {
          legend: {
            position: 'top',
          },
          title: {
            display: true,
            text: 'Brent Oil Price with Detected Change Point',
            font: {
              size: 18,
              family: 'Inter', // Ensure this font is loaded or fallback to sans-serif
            },
          },
          tooltip: {
            mode: 'index',
            intersect: false,
          },
        },
        scales: {
          x: {
            type: 'category', // Use 'category' for date labels
            title: {
              display: true,
              text: 'Date',
            },
            ticks: {
              autoSkip: true,
              maxTicksLimit: 20, // Limit number of ticks for readability
            },
          },
          y: {
            title: {
              display: true,
              text: 'Price (USD)',
            },
          },
        },
        // Add a vertical line for the change point
        annotation: {
          annotations: changePointInfo ? [{
            type: 'line',
            mode: 'vertical',
            scaleID: 'x',
            value: changePointInfo.date, // Use the date string directly
            borderColor: 'rgba(255, 99, 132, 0.8)',
            borderWidth: 2,
            label: {
              content: 'Change Point',
              enabled: true,
              position: 'top',
              font: {
                size: 12,
                weight: 'bold',
              },
            }
          }] : []
        }
      };


      if (loading) {
        return (
          <div className="flex items-center justify-center min-h-screen bg-gray-100">
            <div className="text-lg font-semibold text-gray-700">Loading data...</div>
          </div>
        );
      }

      if (error) {
        return (
          <div className="flex items-center justify-center min-h-screen bg-red-100 text-red-700 p-4 rounded-lg">
            <p>{error}</p>
          </div>
        );
      }

      return (
        <div className="min-h-screen bg-gray-100 p-8 font-sans">
          <header className="mb-8 text-center">
            <h1 className="text-4xl font-extrabold text-gray-900 mb-2">
              Brent Oil Price Dynamics
            </h1>
            <p className="text-xl text-gray-600">
              Bayesian Change Point Analysis
            </p>
          </header>

          <main className="grid grid-cols-1 lg:grid-cols-3 gap-8">
            {/* Left Column: Model Insights & Summary */}
            <div className="lg:col-span-1 bg-white rounded-xl shadow-lg p-6">
              <h2 className="text-2xl font-bold text-gray-800 mb-4 flex items-center">
                <CalendarDays className="mr-2 text-blue-500" size={24} /> Model Insights
              </h2>
              {changePointInfo && (
                <div className="space-y-4">
                  <div className="bg-blue-50 p-4 rounded-lg">
                    <p className="text-lg font-semibold text-blue-800">
                      Most Likely Change Point: <span className="font-bold">{changePointInfo.date}</span> (Day {changePointInfo.index})
                    </p>
                  </div>
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                    <div className="bg-gray-50 p-4 rounded-lg flex items-center">
                      <ArrowDown className="mr-2 text-black" size={20} />
                      <p className="text-gray-700">Mean Before: <span className="font-bold text-black">${changePointInfo.meanBefore.toFixed(2)}</span></p>
                    </div>
                    <div className="bg-gray-50 p-4 rounded-lg flex items-center">
                      <ArrowUp className="mr-2 text-red-500" size={20} />
                      <p className="text-gray-700">Mean After: <span className="font-bold text-red-500">${changePointInfo.meanAfter.toFixed(2)}</span></p>
                    </div>
                  </div>
                  <p className="text-gray-600 text-sm mt-4">
                    *The model detected a significant shift in the average Brent oil price around this date.
                  </p>
                </div>
              )}
            </div>

            {/* Right Column: Interactive Chart */}
            <div className="lg:col-span-2 bg-white rounded-xl shadow-lg p-6">
              <h2 className="text-2xl font-bold text-gray-800 mb-4 flex items-center">
                <DollarSign className="mr-2 text-green-500" size={24} /> Interactive Price Chart
              </h2>
              <div className="relative h-[500px]"> {/* Set a fixed height for the chart container */}
                <Line data={chartData} options={chartOptions} />
              </div>
            </div>
          </main>

          {/* Optional: Add a section for detailed event list or filters later */}
          <footer className="mt-8 text-center text-gray-500 text-sm">
            <p>&copy; 2025 Brent Oil Price Analysis. Powered by PyMC, Flask, and React.</p>
          </footer>
        </div>
      );
    }

    export default App;
    