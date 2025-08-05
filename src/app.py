# ==============================================================================
# Flask Backend for Brent Oil Price Change Point Dashboard
# This Flask application serves the Brent oil price data and detected change
# point information to the React frontend.
# ==============================================================================

# Import necessary libraries
from flask import Flask, jsonify
from flask_cors import CORS # Required for cross-origin requests from React
import pandas as pd
import numpy as np
import pymc as pm
import arviz as az # For model summary, though not directly used in API response here

# --- Configuration ---
app = Flask(__name__)
CORS(app) # Enable CORS for all routes, allowing React app to fetch data

# IMPORTANT: Define the path to your Brent oil price data CSV
# Make sure this path is correct relative to where you run app.py
# Example: If your data is in 'project-root/data/raw/brent_oil_data.csv'
# and app.py is in 'project-root/src/', then the path is correct.
DATA_FILE_PATH = "C:/Users/skibret/Downloads/KAIM/Week 10/Project/Change_Point_Detection/data/raw/BrentOilPrices.csv"
# --- Data Loading and Change Point Calculation (or pre-loaded values) ---
# This section loads the data and performs the change point detection.
# In a production scenario, this might be pre-calculated or loaded from a database.
# For simplicity, we'll run the model here.

df = None
price_data = None
data_mean = None
data_std = None
most_likely_tau = None
change_point_date = None
post_mu1 = None
post_mu2 = None

def load_and_process_data():
    """Loads, processes data, and runs the change point model."""
    global df, price_data, data_mean, data_std, most_likely_tau, change_point_date, post_mu1, post_mu2

    try:
        # Load data, explicitly convert index to datetime
        df = pd.read_csv(DATA_FILE_PATH, index_col='Date')
        df.index = pd.to_datetime(df.index)
        df.rename(columns={'Price': 'Brent Oil Price'}, inplace=True)

        price_data = df['Brent Oil Price'].values
        data_mean = price_data.mean()
        data_std = price_data.std()
        price_data_standardized = (price_data - data_mean) / data_std
        N = len(price_data)

        print("Running Bayesian Change Point Model...")
        with pm.Model() as oil_price_model:
            tau = pm.DiscreteUniform("tau", lower=0, upper=N-1)
            mu1 = pm.Normal("mu1", mu=0, sigma=1)
            mu2 = pm.Normal("mu2", mu=0, sigma=1)
            sigma = pm.Exponential("sigma", 1)
            idx = np.arange(N)
            mu_final = pm.math.switch(tau > idx, mu1, mu2)
            Y_obs = pm.Normal("Y_obs", mu=mu_final, sigma=sigma, observed=price_data_standardized)

        with oil_price_model:
            # Using fewer draws for faster startup in this example,
            # but for robust results, use more (e.g., 2000 tune, 2000 draws).
            trace = pm.sample(1000, tune=500, chains=2, progressbar=False)

        tau_samples = trace.posterior['tau'].values.flatten()
        mu1_samples = trace.posterior['mu1'].values.flatten()
        mu2_samples = trace.posterior['mu2'].values.flatten()

        most_likely_tau = int(np.argmax(np.bincount(tau_samples.astype(int))))
        change_point_date = df.index[most_likely_tau]

        post_mu1 = mu1_samples.mean() * data_std + data_mean
        post_mu2 = mu2_samples.mean() * data_std + data_mean

        print(f"Model run complete. Most likely change point: {change_point_date.strftime('%Y-%m-%d')}")

    except FileNotFoundError:
        print(f"Error: Data file not found at {DATA_FILE_PATH}. Please check the path.")
        # Fallback for demonstration if data isn't found
        df = pd.DataFrame({'Brent Oil Price': np.random.rand(100) * 50 + 20},
                          index=pd.to_datetime(pd.date_range(start='1990-01-01', periods=100)))
        price_data = df['Brent Oil Price'].values
        most_likely_tau = 50
        change_point_date = df.index[most_likely_tau]
        post_mu1 = price_data[:most_likely_tau].mean()
        post_mu2 = price_data[most_likely_tau:].mean()
        print("Using dummy data for demonstration.")
    except Exception as e:
        print(f"An error occurred during data loading or model execution: {e}")
        # Fallback to dummy data if model fails
        df = pd.DataFrame({'Brent Oil Price': np.random.rand(100) * 50 + 20},
                          index=pd.to_datetime(pd.date_range(start='1990-01-01', periods=100)))
        price_data = df['Brent Oil Price'].values
        most_likely_tau = 50
        change_point_date = df.index[most_likely_tau]
        post_mu1 = price_data[:most_likely_tau].mean()
        post_mu2 = price_data[most_likely_tau:].mean()
        print("Using dummy data due to an error.")


# Load data and run model when the Flask app starts
with app.app_context():
    load_and_process_data()


# --- API Endpoints ---
@app.route('/api/oil_data', methods=['GET'])
def get_oil_data():
    """
    Returns the Brent oil price data and change point information.
    """
    if df is None:
        return jsonify({"error": "Data not loaded"}), 500

    # Prepare data for JSON response
    data_for_frontend = df.reset_index().to_dict(orient='records')

    response_data = {
        "prices": data_for_frontend,
        "change_point_index": most_likely_tau,
        "change_point_date": change_point_date.strftime('%Y-%m-%d'),
        "mean_before": round(post_mu1, 2),
        "mean_after": round(post_mu2, 2)
    }
    return jsonify(response_data)

# --- Main execution ---
if __name__ == '__main__':
    # To run the Flask app, execute this file: python src/app.py
    # It will be accessible at http://127.0.0.1:5000
    app.run(debug=True) # debug=True enables auto-reloading and better error messages
