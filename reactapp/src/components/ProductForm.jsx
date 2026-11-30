import React, { useState } from "react";
import { createProduct } from "../utils/api";
import { useNavigate } from "react-router-dom";
import { ArrowLeft, Save } from "lucide-react";
import { Button, ErrorState, Input, Panel, SectionHeader } from "../design/primitives";

const ProductForm = ({ onSave, onCancel }) => {
  const [product, setProduct] = useState({
    name: "",
    description: "",
    price: "",
    category: "",
    stockQuantity: "",
    imageUrl: "",
  });
  const [error, setError] = useState("");
  const navigate = useNavigate();

  const handleChange = (e) => {
    const { name, value } = e.target;
    setProduct({ ...product, [name]: value });
    setError("");
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    try {
      const formatted = {
        ...product,
        price: parseFloat(product.price) || 0,
        stockQuantity: parseInt(product.stockQuantity) || 0,
      };
      const response = await createProduct(formatted);
      if (onSave) onSave(response);
      navigate("/admin/products");
    } catch {
      setError("Invalid product data. Please check your inputs.");
    }
  };

  const handleCancel = () => {
    if (onCancel) onCancel();
    navigate("/admin/products");
  };

  const fields = [
    { key: "name", label: "Product Name", type: "text", required: true },
    { key: "description", label: "Description", type: "text", required: true },
    { key: "price", label: "Price (₹)", type: "number", required: true },
    { key: "category", label: "Category", type: "text", required: true },
    { key: "stockQuantity", label: "Stock Quantity", type: "number", required: true },
    { key: "imageUrl", label: "Image URL", type: "text", required: false },
  ];

  return (
    <div className="mx-auto w-full max-w-2xl space-y-6">
      <SectionHeader
        level={1}
        eyebrow="Catalogue"
        title="Add New Product"
        description="Prices are entered and stored in Indian rupees (₹)."
        actions={
          <Button variant="ghost" size="sm" onClick={handleCancel}>
            <ArrowLeft className="h-4 w-4" aria-hidden="true" />
            Back
          </Button>
        }
      />

      {error && (
        <ErrorState title="Could not save this product" message={error} compact />
      )}

      <Panel>
        <form onSubmit={handleSubmit} className="space-y-4">
          {fields.map(({ key, label, type, required }) => (
            <Input
              key={key}
              id={key}
              name={key}
              label={label}
              value={product[key]}
              onChange={handleChange}
              type={type}
              required={required}
              data-testid={`${key}-input`}
            />
          ))}

          <div className="flex flex-wrap justify-end gap-3 pt-2">
            <Button
              type="button"
              variant="secondary"
              onClick={handleCancel}
              data-testid="form-cancel"
            >
              Cancel
            </Button>
            <Button type="submit" data-testid="form-save">
              <Save className="h-4 w-4" aria-hidden="true" />
              Save Product
            </Button>
          </div>
        </form>
      </Panel>
    </div>
  );
};

export default ProductForm;
