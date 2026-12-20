import { Router } from 'express';
import { protect, authorize } from '../middleware/auth.js';
import { validate } from '../middleware/validate.js';
import { listCategories, createCategory, updateCategory, deleteCategory, categoryValidator } from '../controllers/categoryController.js';
import { listProducts, getProduct, createProduct, updateProduct, deleteProduct, adjustStock, stockHistory, productValidator } from '../controllers/productController.js';

const cat = Router();
cat.use(protect);
cat.get('/', listCategories);
cat.post('/', authorize('ADMIN'), categoryValidator, validate, createCategory);
cat.put('/:id', authorize('ADMIN'), categoryValidator, validate, updateCategory);
cat.delete('/:id', authorize('ADMIN'), deleteCategory);

const prod = Router();
prod.use(protect);
prod.get('/', listProducts);
prod.post('/', authorize('ADMIN'), productValidator, validate, createProduct);
prod.get('/:id', getProduct);
prod.put('/:id', authorize('ADMIN'), productValidator, validate, updateProduct);
prod.delete('/:id', authorize('ADMIN'), deleteProduct);
prod.post('/:id/adjust-stock', authorize('ADMIN'), adjustStock);
prod.get('/:id/stock-history', stockHistory);

export { cat as categoryRoutes, prod as productRoutes };
