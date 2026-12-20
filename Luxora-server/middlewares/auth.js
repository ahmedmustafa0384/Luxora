const jwt = require('jsonwebtoken');
const User = require('../models/user');

// Middleware to authenticate user
const isAuth = async (req, res, next) => {
    let token = req.headers.authorization;
    if (!token) return res.status(401).json({ message: "Unauthorized: No token provided" });
    
    // Support both "Bearer <token>" and raw token formats
    if (token.startsWith("Bearer ")) token = token.split(" ")[1];

    try {
        const decoded = jwt.verify(token, process.env.JWT_SECRET);
        const user = await User.findById(decoded.id).select("-password");
        if (!user) return res.status(401).json({ message: "Unauthorized: User not found" });
        
        req.user = user;
        next();
    } catch (error) {
        return res.status(401).json({ message: "Unauthorized: Invalid token" });
    }
};

// Generic Role-Based Access Control
const authorize = (...roles) => {
    return (req, res, next) => {
        if (!req.user || !roles.includes(req.user.role)) {
            return res.status(403).json({ 
                message: `Forbidden: Role '${req.user?.role}' does not have access to this resource` 
            });
        }
        next();
    };
};

module.exports = { isAuth, authorize };